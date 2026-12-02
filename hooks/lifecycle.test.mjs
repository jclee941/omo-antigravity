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
  writeFileSync(join(cwd,'.omo/rules/types.md'),'---\nglobs: ["**/*.ts"]\n---\nPreserve type witness F29.');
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
});

test('writing an unsupported file does not add a language-server warning', t => {
  const {cwd,invoke} = fixture(t);
  writeFileSync(join(cwd,'fixture.omo-unsupported'),'fixture\n');
  invoke('PostToolUse', {toolCall:{name:'write_file',args:{Path:'fixture.omo-unsupported',Content:'fixture\n'}}},
    {OMO_AGY_EDIT_DIAGNOSTICS:undefined});
  assert.deepEqual(invoke('PreInvocation').injectSteps, []);
});

test('local metrics are opt-in and omit prompts and paths',t=>{
  const {data,invoke}=fixture(t);
  invoke('SessionStart');
  const file=join(data,'session-counts.jsonl');
  assert.throws(()=>readFileSync(file),{code:'ENOENT'});
  invoke('SessionStart',{lastUserInput:'sensitive text'},{OMO_AGY_LOCAL_METRICS:'1'});
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(file,'utf8'))).sort(),['date','model']);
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
