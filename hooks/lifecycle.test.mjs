import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'omo-hook-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const cwd = join(dir,'workspace');
  const data = join(dir,'data');
  mkdirSync(join(cwd,'.git'),{recursive:true});
  mkdirSync(join(cwd,'.omo','rules'),{recursive:true});
  function invoke(hookEventName,fields={},env={}) {
    const call=spawnSync(process.execPath,[fileURLToPath(new URL('./lifecycle.mjs',import.meta.url))],{
      cwd:dir, maxBuffer:8*1024*1024, input:JSON.stringify({cwd,conversationId:'one',hookEventName,...fields}), encoding:'utf8',
      env:{...process.env,HOME:dir,PLUGIN_DATA:data,...env}
    });
    assert.equal(call.status,0,call.stderr);
    assert.equal(call.stderr,'');
    return JSON.parse(call.stdout);
  }
  return {dir,cwd,data,invoke};
}

test('static and glob rules reach the correct conversation and drain only once',t=>{
  const {cwd,invoke}=fixture(t);
  writeFileSync(join(cwd,'CONTEXT.md'),'Use ledger fixture F13.');
  writeFileSync(join(cwd,'.omo/rules/types.md'),'\uFEFF---\nglobs: ["**/*.ts"]\n---\nPreserve type witness F29.');
  writeFileSync(join(cwd,'main.ts'),'let v=4;');
  const first=invoke('SessionStart');
  assert.ok(first.injectSteps.every(step => Object.keys(step).join() === 'systemMessage' && typeof step.systemMessage.systemMessage === 'string' && step.systemMessage.systemMessage.length > 0));
  assert.match(JSON.stringify(first),/F13/);
  assert.doesNotMatch(JSON.stringify(first),/F29/);
  const event={toolCall:{id:'test',name:'read_file',args:{Path:join(cwd,'main.ts')}}};
  invoke('PostToolUse',{...event,error:'denied'});
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
  assert.deepEqual(invoke('PostToolUse',event),{});
  assert.deepEqual(invoke('PreInvocation',{conversationId:'two'}).injectSteps,[]);
  const queued=invoke('PreInvocation');
  assert.ok(queued.injectSteps.every(step => Object.keys(step).join() === 'systemMessage' && typeof step.systemMessage.systemMessage === 'string' && step.systemMessage.systemMessage.length > 0));
  assert.match(JSON.stringify(queued),/F29/);
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
});

test('instruction files that the host and the rules engine skip reach the conversation once',t=>{
  const {cwd,invoke}=fixture(t);
  mkdirSync(join(cwd,'.claude/rules'),{recursive:true});
  mkdirSync(join(cwd,'src'));
  writeFileSync(join(cwd,'CLAUDE.md'),'Claude file C11.');
  writeFileSync(join(cwd,'.cursorrules'),'Cursor file C12.');
  writeFileSync(join(cwd,'.omo/rules/plain.md'),'Plain rule C13.');
  writeFileSync(join(cwd,'.claude/rules/plain.md'),'Plain rule C14.');
  writeFileSync(join(cwd,'src/AGENTS.md'),'Nested guide C15.');
  writeFileSync(join(cwd,'src/main.ts'),'let v=4;');
  const first=JSON.stringify(invoke('SessionStart'));
  for (const marker of ['C11','C12','C13','C14']) assert.match(first,new RegExp(marker));
  assert.doesNotMatch(first,/C15/);
  assert.deepEqual(invoke('SessionStart').injectSteps,[]);
  const read={toolCall:{id:'read',name:'read_file',args:{Path:join(cwd,'src/main.ts')}}};
  invoke('PostToolUse',read);
  assert.match(JSON.stringify(invoke('PreInvocation')),/C15/);
  invoke('PostToolUse',read);
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
  writeFileSync(join(cwd,'AGENTS.md'),'Root guide.');
  const other=JSON.stringify(invoke('SessionStart',{conversationId:'two'}));
  assert.match(other,/C12/);
  assert.doesNotMatch(other,/C11/);
});

test('large nested guides reach the model in ancestor order without dropping later guides',t=>{
  const {cwd,invoke}=fixture(t);
  const target=join(cwd,'src','feature','lib','main.ts');
  mkdirSync(join(cwd,'src','feature','lib'),{recursive:true});
  const guides=['A'.repeat(17600)+' outer', '한글🌙'.repeat(18500)+' middle', 'inner'];
  for (const [i,folder] of ['src','src/feature','src/feature/lib'].entries()) {
    writeFileSync(join(cwd,folder,'AGENTS.md'), guides[i]);
  }
  writeFileSync(target,'let x=1;');
  const read={toolCall:{id:'read',name:'read_file',args:{Path:target}}};
  invoke('PostToolUse',read);
  const steps=invoke('PreInvocation').injectSteps.map(step=>step.systemMessage.systemMessage);
  assert.ok(steps.every(message=>message.isWellFormed()));
  const delivered=steps.join('');
  let offset=0;
  for (const guide of guides) {
    const position=delivered.indexOf(guide,offset);
    assert.ok(position>=offset,'expected the complete next ancestor guide');
    offset=position+guide.length;
  }
  invoke('PostToolUse',read);
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
});

test('restoring an earlier guide delivers it again and subsequent unchanged reads stay quiet',t=>{
  const {cwd,invoke}=fixture(t);
  mkdirSync(join(cwd,'src'));
  const guide=join(cwd,'src/AGENTS.md');
  const read={toolCall:{name:'read_file',args:{Path:join(cwd,'src/code.ts')}}};
  for (const revision of ['first approval','second approval','first approval']) {
    writeFileSync(guide,revision);
    invoke('PostToolUse',read);
    const delivered=invoke('PreInvocation').injectSteps.map(step=>step.systemMessage.systemMessage);
    assert.equal(delivered.filter(message=>message.includes(revision)).length,1);
    invoke('PostToolUse',read);
    assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
  }
});

test('an interrupted stdout transfer replays complete guide and ordinary feedback on the next drain', {timeout:15000}, async t => {
  const {cwd,data,invoke}=fixture(t);
  const guide='🌙'.repeat(600000);
  mkdirSync(join(cwd,'src'));
  writeFileSync(join(cwd,'src/AGENTS.md'),guide);
  const read={toolCall:{name:'read_file',args:{Path:'src/main.ts'}}};
  invoke('PostToolUse',read);
  const queue=join(data,'feedback',createHash('sha256').update('one').digest('hex'));
  writeFileSync(join(queue,'0.txt'),'ordinary pending');
  const hook=fileURLToPath(new URL('./lifecycle.mjs',import.meta.url));
  const child=spawn(process.execPath,[hook],{env:{...process.env,PLUGIN_DATA:data}});
  t.after(()=>child.kill('SIGKILL'));
  const exited=once(child,'exit');
  const readable=once(child.stdout,'readable');
  child.stdin.end(JSON.stringify({hookEventName:'PreInvocation',cwd,conversationId:'one'}));
  await readable;
  assert.ok(child.stdout.read(1),'first byte of the reply reached the pipe');
  if (process.platform === 'linux') {
    const owner=JSON.parse(readFileSync(join(queue,'.drain-owner'),'utf8'));
    assert.equal(owner.pid,child.pid);
    assert.match(owner.identity,/^[0-9a-f-]{36}\/\d+$/);
  }
  assert.equal(existsSync(join(queue,'guide-versions.json')),false,'a partial pipe write must leave the guide uncheckpointed');
  assert.deepEqual(invoke('PreInvocation').injectSteps,[],'a competing drain must leave live work alone');
  child.kill('SIGKILL');
  assert.equal((await exited)[1],'SIGKILL');

  const replay=invoke('PreInvocation').injectSteps.map(step=>step.systemMessage.systemMessage);
  assert.ok(replay.includes('ordinary pending'));
  assert.ok(replay.join('').includes(guide),'the full guide survives a partial stdout transfer');
  invoke('PostToolUse',read);
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
});

test('a reused Linux PID releases pending feedback without waiting for the unrelated process to exit', {
  skip: process.platform !== 'linux',
}, t=>{
  const {data,invoke}=fixture(t);
  const queue=join(data,'feedback',createHash('sha256').update('one').digest('hex'));
  mkdirSync(queue,{recursive:true});
  writeFileSync(join(queue,'pending.txt'),'feedback from the previous process');
  const owner=join(queue,'.drain-owner');
  writeFileSync(owner,String(process.pid));
  assert.deepEqual(invoke('PreInvocation').injectSteps,[],'respect a live PID-only owner');
  const bootId=readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();
  const stat=readFileSync('/proc/self/stat','utf8');
  const startTicks=BigInt(stat.slice(stat.lastIndexOf(')')+2).split(' ')[19]);
  writeFileSync(owner,JSON.stringify({pid:process.pid,identity:bootId+'/'+(startTicks-1n)}));
  const replay=invoke('PreInvocation').injectSteps.map(step=>step.systemMessage.systemMessage);
  assert.deepEqual(replay,['feedback from the previous process']);
});

test('dead legacy claims replay even when the old hook already saved the guide digest',t=>{
  const {cwd,data,invoke}=fixture(t);
  mkdirSync(join(cwd,'src'));
  writeFileSync(join(cwd,'src/AGENTS.md'),'pending legacy instructions');
  const read={toolCall:{name:'read_file',args:{Path:'src/main.ts'}}};
  invoke('PostToolUse',read);
  invoke('PreInvocation');
  invoke('PostToolUse',read);
  const queue=join(data,'feedback',createHash('sha256').update('one').digest('hex'));
  const claim=join(queue,readdirSync(queue).find(name=>name.endsWith('.guides')));
  const dead=spawnSync(process.execPath,['-e','']).pid;
  renameSync(claim,claim+'.'+dead);
  const live=join(queue,'1.txt.'+process.pid);
  writeFileSync(live,'live feedback');
  writeFileSync(join(queue,'0.txt.'+dead),'legacy feedback');
  const replay=invoke('PreInvocation').injectSteps.map(step=>step.systemMessage.systemMessage);
  assert.ok(replay.includes('legacy feedback'));
  assert.ok(replay.join('').includes('pending legacy instructions'));
  assert.equal(replay.includes('live feedback'),false);
  assert.equal(readFileSync(live,'utf8'),'live feedback');
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
});

test('a successful edit delivers errors from the workspace language server by default', {
  skip: spawnSync('clangd',['--version']).status !== 0 && 'requires clangd',
}, t => {
  const {cwd,invoke} = fixture(t);
  writeFileSync(join(cwd,'source.c'),'int main(void) { return missing_receipt; }\n');
  const event = {toolCall:{name:'edit_file',args:{Path:'source.c',Target:'0',Replacement:'missing_receipt'}}};

  invoke('PostToolUse', event, {OMO_AGY_EDIT_DIAGNOSTICS:'0'});
  assert.deepEqual(invoke('PreInvocation').injectSteps, []);
  invoke('PostToolUse', event, {OMO_AGY_EDIT_DIAGNOSTICS:undefined});
  const messages = invoke('PreInvocation').injectSteps.map(step => step.systemMessage.systemMessage);
  assert.ok(messages.some(message => /undeclared.*missing_receipt/i.test(message)), messages.join('\n'));

  const rename = {toolCall:{name:'call_mcp_tool',args:{ServerName:'omo_lsp',ToolName:'rename',Arguments:{filePath:join(cwd,'other.c')}}},
    result:'Applied 1 edit(s) to 1 file(s):\n  - '+join(cwd,'source.c')};
  invoke('PostToolUse', rename, {OMO_AGY_EDIT_DIAGNOSTICS:undefined});
  assert.match(JSON.stringify(invoke('PreInvocation')), /missing_receipt/);
});

test('writing an unsupported file does not add a language-server warning', t => {
  const {cwd,invoke} = fixture(t);
  writeFileSync(join(cwd,'fixture.omo-unsupported'),'fixture\n');
  invoke('PostToolUse', {toolCall:{name:'write_file',args:{Path:'fixture.omo-unsupported',Content:'fixture\n'}}},
    {OMO_AGY_EDIT_DIAGNOSTICS:undefined});
  assert.deepEqual(invoke('PreInvocation').injectSteps, []);
});

test('LSP format queues edit feedback only after a write, with support for hosts that omit results', t => {
  const {cwd,invoke} = fixture(t);
  const path = join(cwd,'sample data.ts');
  writeFileSync(path,'let v=4;');
  writeFileSync(join(cwd,'.omo/rules/types.md'),'---\nglobs: ["**/*.ts"]\n---\nCheck witness F31.');
  const toolCall = {name:'call_mcp_tool',args:{ServerName:'omo_lsp',ToolName:'format',Arguments:{filePath:path}}};
  const cases = [
    [{result:'Already formatted: '+path}, false],
    [{result:'Formatting unavailable for '+path+': the language server does not advertise documentFormattingProvider.'}, false],
    [{result:'Formatted '+path+' (+1/-1 lines)'}, true],
    [{}, true],
  ];
  for (const [index,[fields,changed]] of cases.entries()) {
    const conversationId = 'case-'+index;
    invoke('PostToolUse',{conversationId,toolCall,...fields},{OMO_AGY_EDIT_DIAGNOSTICS:'0'});
    const messages = invoke('PreInvocation',{conversationId}).injectSteps;
    assert.equal(messages.some(step => step.systemMessage.systemMessage.includes('F31')), changed);
  }
});

test('a rename checks up to five distinct files in the server receipt', t => {
  const {cwd,invoke} = fixture(t);
  const paths = Array.from({length:6},(_,i) => join(cwd,'file'+i+'.ts'));
  paths.forEach((path,i) => {
    writeFileSync(path,'let v=4;');
    writeFileSync(join(cwd,'.omo/rules/target'+i+'.md'),'---\nglobs: ["**/file'+i+'.ts"]\n---\nWitness RC'+i+'.');
  });
  const toolCall = {name:'call_mcp_tool',args:{ServerName:'omo_lsp',ToolName:'rename',Arguments:{filePath:paths[5]}}};
  const env = {OMO_AGY_EDIT_DIAGNOSTICS:'0'};
  invoke('PostToolUse',{toolCall,result:'Applied 0 edit(s) to 0 file(s):'},env);
  assert.deepEqual(invoke('PreInvocation').injectSteps,[]);
  const result = 'Applied 6 edit(s) to 6 file(s):\n' + paths.map(path => '  - '+path).join('\n');
  invoke('PostToolUse',{toolCall,result},env);
  const receipts = JSON.stringify(invoke('PreInvocation')).match(/RC\d/g) ?? [];
  assert.deepEqual(receipts.sort(),['RC0','RC1','RC2','RC3','RC4']);
});

test('local metrics are opt-in and omit prompts and paths',t=>{
  const {data,invoke}=fixture(t);
  invoke('SessionStart');
  const file=join(data,'session-counts.jsonl');
  assert.throws(()=>readFileSync(file),{code:'ENOENT'});
  invoke('SessionStart',{lastUserInput:'sensitive text'},{OMO_AGY_LOCAL_METRICS:'1'});
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(file,'utf8'))).sort(),['date','model']);
});

test('a subagent session is not counted and gets no reminder of unfinished runs',t=>{
  const {cwd,data,invoke}=fixture(t);
  mkdirSync(join(cwd,'.omo/plans'),{recursive:true});
  writeFileSync(join(cwd,'.omo/plans/example.md'),'# Example\n## Todos\n- [ ] 1. Check the ledger\n');
  const cli=fileURLToPath(new URL('../skills/ulw-execute/scripts/workflow.mjs',import.meta.url));
  assert.equal(spawnSync(process.execPath,[cli,'start','r1','example'],{cwd,encoding:'utf8'}).status,0);
  const env={OMO_AGY_LOCAL_METRICS:'1'};
  assert.match(JSON.stringify(invoke('SessionStart',{rootConversationId:'one'},env)),/\br1\b/);
  const child=invoke('SessionStart',{conversationId:'child',rootConversationId:'one'},env);
  assert.doesNotMatch(JSON.stringify(child),/\br1\b/);
  assert.equal(readFileSync(join(data,'session-counts.jsonl'),'utf8').trim().split('\n').length,1);
});

test('session start removes state that no conversation has used for thirty days',t=>{
  const {data,invoke}=fixture(t);
  const idle=new Date(Date.now()-31*24*60*60*1000);
  mkdirSync(join(data,'sessions'),{recursive:true});
  for (const name of ['idle','recent']) {
    mkdirSync(join(data,'feedback',name),{recursive:true});
    writeFileSync(join(data,'sessions',name+'.json'),'{}');
  }
  for (const path of ['feedback/idle','sessions/idle.json']) utimesSync(join(data,path),idle,idle);
  invoke('SessionStart');
  assert.deepEqual(['feedback/idle','sessions/idle.json','feedback/recent','sessions/recent.json'].map(path=>existsSync(join(data,path))),[false,false,true,true]);
});

test('continuation only touches a named actionable run and respects cancellation and repeat stops',t=>{
  const {cwd,invoke}=fixture(t);
  mkdirSync(join(cwd,'.omo/plans'),{recursive:true});
  writeFileSync(join(cwd,'.omo/plans/example.md'),'# Example\n## Todos\n- [ ] 1. Check the ledger\n');
  const cli=fileURLToPath(new URL('../skills/ulw-execute/scripts/workflow.mjs',import.meta.url));
  function work(...args) {const r=spawnSync(process.execPath,[cli,...args],{cwd,encoding:'utf8'});assert.equal(r.status,0,r.stderr);}
  work('start','r1','example');
  const event={fullyIdle:true,executionNum:0,terminationReason:'NO_TOOL_CALL',lastUserInput:'/omo:ulw-loop r1'};
  assert.equal(invoke('Stop',event).decision,'continue');
  assert.deepEqual(invoke('Stop',{...event,lastUserInput:'/omo:ulw-loop unrelated'}),{});
  assert.deepEqual(invoke('Stop',{...event,continuationActive:true}),{});
  assert.deepEqual(invoke('Stop',{...event,terminationReason:'USER_CANCELED'}),{});
  work('block','r1','1','Waiting for the test fixture');
  assert.deepEqual(invoke('Stop',event),{});
});

test('comment-checker handles Write, single Edit, MultiEdit, relative paths, and ignores empty Edits or reads', t => {
  const {cwd,data,invoke} = fixture(t);
  const bin = join(data,'bin');
  mkdirSync(bin,{recursive:true});
  const log = join(data,'cc-calls.jsonl');
  const stub = join(bin,'comment-checker');
  writeFileSync(stub, [
    '#!/usr/bin/env node',
    'import { appendFileSync, readFileSync } from "node:fs";',
    'const payload = JSON.parse(readFileSync(0,"utf8"));',
    `appendFileSync(${JSON.stringify(log)}, JSON.stringify({ tool_name: payload.tool_name, tool_input: payload.tool_input }) + "\\n");`,
    'process.stderr.write("CC:" + payload.tool_name + ":" + payload.tool_input.file_path);',
    'process.exit(2);',
  ].join('\n'));
  chmodSync(stub, 0o755);
  const env = {OMO_AGY_EDIT_DIAGNOSTICS:'0', PATH:bin + delimiter + (process.env.PATH ?? '')};
  const target = join(cwd,'multi.js');
  writeFileSync(target,'const a = 1;\nconst b = 2;\n');

  // 1. write_file -> Write with resolved absolute path
  invoke('PostToolUse', {toolCall:{name:'write_file',args:{Path:'multi.js',Content:'// note\nconst a = 1;\n'}}}, env);
  assert.match(JSON.stringify(invoke('PreInvocation')), new RegExp('CC:Write:' + target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  // 2. single edit_file -> Edit
  invoke('PostToolUse', {toolCall:{name:'edit_file',args:{Path:'multi.js',Target:'const a = 1;',Replacement:'// set a\nconst a = 1;'}}}, env);
  assert.match(JSON.stringify(invoke('PreInvocation')), /CC:Edit:/);

  // 3. multi-edit edit_file -> MultiEdit (including omitted Target defaulting to "")
  invoke('PostToolUse', {toolCall:{name:'edit_file',args:{Path:'multi.js',Edits:[
    {Target:'const a = 1;',Replacement:'// set a\nconst a = 1;'},
    {Replacement:'// appended\nconst b = 2;'},
  ]}}}, env);
  assert.match(JSON.stringify(invoke('PreInvocation')), /CC:MultiEdit:/);

  // 4. empty Edits, read_file, and LSP format must NOT invoke comment-checker
  invoke('PostToolUse', {toolCall:{name:'edit_file',args:{Path:'multi.js',Edits:[]}}}, env);
  invoke('PostToolUse', {toolCall:{name:'read_file',args:{Path:'multi.js'}}}, env);
  invoke('PostToolUse', {toolCall:{name:'call_mcp_tool',args:{ServerName:'omo_lsp',ToolName:'format',Arguments:{filePath:target}}}, result:'Formatted ' + target}, env);
  assert.deepEqual(invoke('PreInvocation').injectSteps, []);

  const calls = readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  assert.equal(calls.length, 3);
  assert.equal(calls[0].tool_name, 'Write');
  assert.equal(calls[0].tool_input.file_path, target);
  assert.equal(calls[1].tool_name, 'Edit');
  assert.equal(calls[1].tool_input.old_string, 'const a = 1;');
  assert.equal(calls[2].tool_name, 'MultiEdit');
  assert.deepEqual(calls[2].tool_input.edits, [
    {old_string:'const a = 1;', new_string:'// set a\nconst a = 1;'},
    {old_string:'', new_string:'// appended\nconst b = 2;'},
  ]);
});

test('upstream omo.jsonc telemetry.enabled=false suppresses opt-in local metrics', t => {
  const {dir,cwd,data,invoke} = fixture(t);
  mkdirSync(join(dir,'.omo'), {recursive:true});
  writeFileSync(join(dir,'.omo','omo.jsonc'), '// disable telemetry\n{ "telemetry": { "enabled": false, }, }\n');
  invoke('SessionStart', {}, {OMO_AGY_LOCAL_METRICS:'1'});
  assert.equal(existsSync(join(data,'session-counts.jsonl')), false);

  // Project override re-enabling telemetry allows opt-in metrics again.
  writeFileSync(join(cwd,'.omo','omo.jsonc'), '{ "[native]": { "telemetry": { "enabled": true } } }\n');
  invoke('SessionStart', {conversationId:'two'}, {OMO_AGY_LOCAL_METRICS:'1'});
  assert.equal(existsSync(join(data,'session-counts.jsonl')), true);
});

test('session start reminds the lead of unfinished upstream Boulder work without duplicating tracked runs or notifying subagents', t => {
  const {cwd,invoke} = fixture(t);
  mkdirSync(join(cwd,'.omo','plans'), {recursive:true});
  writeFileSync(join(cwd,'.omo','plans','migrate.md'), '# Migrate\n## Todos\n- [ ] 1. Migrate storage\n');
  writeFileSync(join(cwd,'.omo','boulder.json'), JSON.stringify({
    schema_version: 2,
    active_work_id: 'migrate-1234abcd',
    works: {
      'migrate-1234abcd': {
        work_id: 'migrate-1234abcd',
        active_plan: '.omo/plans/migrate.md',
        plan_name: 'migrate',
        status: 'active',
        started_at: '2026-12-03T00:00:00Z',
        session_ids: ['senpi:s1'],
      },
      'done-00000001': {
        work_id: 'done-00000001',
        active_plan: '.omo/plans/old.md',
        plan_name: 'old',
        status: 'completed',
        started_at: '2026-12-01T00:00:00Z',
        session_ids: ['senpi:s0'],
      },
    },
    active_plan: '.omo/plans/migrate.md',
    plan_name: 'migrate',
    status: 'active',
    started_at: '2026-12-03T00:00:00Z',
    session_ids: ['senpi:s1'],
  }, null, 2));

  const leadMsg = JSON.stringify(invoke('SessionStart', {rootConversationId:'one'}));
  assert.match(leadMsg, /migrate-1234abcd \(migrate\)/);
  assert.doesNotMatch(leadMsg, /done-00000001/);

  const childMsg = JSON.stringify(invoke('SessionStart', {conversationId:'child', rootConversationId:'one'}));
  assert.doesNotMatch(childMsg, /migrate-1234abcd/);

  // Once imported into a local run, SessionStart reports the local run and does not emit a duplicate Boulder notice.
  const cli = fileURLToPath(new URL('../skills/ulw-execute/scripts/workflow.mjs', import.meta.url));
  const imported = spawnSync(process.execPath, [cli, 'import-boulder'], {cwd, encoding:'utf8'});
  assert.equal(imported.status, 0, imported.stderr);
  const afterImport = JSON.stringify(invoke('SessionStart', {conversationId:'lead-2', rootConversationId:'lead-2'}));
  assert.match(afterImport, /Unfinished OmO runs in this workspace: migrate-1234abcd/);
  assert.doesNotMatch(afterImport, /Unfinished upstream OmO Boulder work/);
});

test('shared long PLUGIN_DATA LSP daemon stays reachable across different per-run TMPDIRs', {
  skip: spawnSync('clangd',['--version']).status !== 0 && 'requires clangd',
}, t => {
  const {cwd,data} = fixture(t);
  const longData = join(data, 'provider-profile-' + 'a'.repeat(80), 'antigravity-acp', 'plugin_data', 'omo');
  const tmpA = join(data, 'run-aaa111');
  const tmpB = join(data, 'run-bbb222');
  mkdirSync(longData, {recursive:true});
  mkdirSync(tmpA, {recursive:true});
  mkdirSync(tmpB, {recursive:true});
  t.after(() => {
    const vdir = join(longData, 'lsp', 'v0.1.0');
    try {
      const owner = JSON.parse(readFileSync(join(vdir, 'daemon.owner'), 'utf8'));
      if (typeof owner?.pid === 'number') {
        try { process.kill(owner.pid, 'SIGTERM'); } catch {}
      }
      if (typeof owner?.endpoint?.path === 'string' && owner.endpoint.path.startsWith('/tmp/omo-lsp-')) {
        rmSync(join(owner.endpoint.path, '..'), {recursive:true, force:true});
      }
    } catch {}
  });
  writeFileSync(join(cwd,'broken.c'),'int main(void) { return missing_cross_run; }\n');
  const hook = fileURLToPath(new URL('./lifecycle.mjs', import.meta.url));
  const event = {cwd, conversationId:'cross-tmp', hookEventName:'PostToolUse',
    toolCall:{name:'edit_file',args:{Path:'broken.c',Target:'0',Replacement:'missing_cross_run'}}};

  function runWithTmp(runTmp, hookEventName, extra = {}) {
    const call = spawnSync(process.execPath, [hook], {
      cwd: data,
      input: JSON.stringify({...event, hookEventName, ...extra}),
      encoding: 'utf8',
      env: {...process.env, HOME:data, PLUGIN_DATA:longData, TMPDIR:runTmp, OMO_AGY_EDIT_DIAGNOSTICS:undefined},
    });
    assert.equal(call.status, 0, call.stderr);
    return JSON.parse(call.stdout);
  }

  runWithTmp(tmpA, 'PostToolUse');
  const first = JSON.stringify(runWithTmp(tmpA, 'PreInvocation'));
  assert.match(first, /undeclared.*missing_cross_run/i);

  runWithTmp(tmpB, 'PostToolUse', {conversationId:'cross-tmp-2'});
  const second = JSON.stringify(runWithTmp(tmpB, 'PreInvocation', {conversationId:'cross-tmp-2'}));
  assert.match(second, /undeclared.*missing_cross_run/i);
  assert.doesNotMatch(second, /LSP daemon unreachable/);
});
