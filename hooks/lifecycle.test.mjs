import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
      cwd:dir, input:JSON.stringify({cwd,conversationId:'one',hookEventName,...fields}), encoding:'utf8',
      env:{...process.env,HOME:dir,PLUGIN_DATA:data,...env}
    });
    assert.equal(call.status,0,call.stderr);
    assert.equal(call.stderr,'');
    return JSON.parse(call.stdout);
  }
  return {cwd,data,invoke};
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
  const guides=['A'.repeat(9000)+' outer', 'B'.repeat(9000)+' middle', 'inner'];
  for (const [i,folder] of ['src','src/feature','src/feature/lib'].entries()) {
    writeFileSync(join(cwd,folder,'AGENTS.md'), guides[i]);
  }
  writeFileSync(target,'let x=1;');
  const read={toolCall:{id:'read',name:'read_file',args:{Path:target}}};
  invoke('PostToolUse',read);
  const delivered=invoke('PreInvocation').injectSteps.map(step=>step.systemMessage.systemMessage).join('\n');
  let offset=0;
  for (const guide of guides) {
    const position=delivered.indexOf(guide,offset);
    assert.ok(position>=offset,'expected the complete next ancestor guide');
    offset=position+guide.length;
  }
  invoke('PostToolUse',read);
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
