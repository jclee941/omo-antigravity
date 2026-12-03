import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTelemetryEnabled, loadOmoConfig } from '../runtime/omo-config.mjs';
import { readActiveBoulderWorks, withStateFileLock } from '../skills/ulw-execute/scripts/boulder.mjs';

const installed = relative => fileURLToPath(new URL('../' + relative, import.meta.url));

function runRules(event, input, timeout = 3000) {
  const action = event === 'SessionStart' ? 'session-start' : 'post-tool-use';
  const child = spawnSync(process.execPath, [installed('runtime/rules/cli.mjs'), 'hook', action], {
    input: JSON.stringify(input), encoding: 'utf8', timeout, maxBuffer: 128 * 1024,
    env: { ...process.env, CODEX_RULES_DISABLE_BUNDLED: '1' }
  });
  if (child.status !== 0) throw new Error('Project rules engine failed: ' + (child.error?.message ?? child.stderr?.slice(0, 300)));
  return child.stdout.trim() ? JSON.parse(child.stdout).hookSpecificOutput?.additionalContext : '';
}

function asInput(event) {
  return {
    session_id: event.conversationId, turn_id: String(event.stepIdx ?? 0),
    hook_event_name: event.hookEventName, model: event.modelName ?? '', cwd: event.cwd,
    permission_mode: 'host', transcript_path: null, source: 'resume'
  };
}

// agy accepts context at PreInvocation. Each edit publishes its feedback atomically.
function queueNotes(directory, ...messages) {
  const notes = messages.filter(Boolean);
  if (!notes.length) return;
  mkdirSync(directory, {recursive:true, mode:0o700});
  const batch = join(directory, Date.now() + '-' + randomUUID());
  for (const [index, text] of notes.entries()) {
    const entry = batch + '-' + String(index).padStart(6, '0');
    writeFileSync(entry + '.tmp', text.slice(0, 16000), {mode:0o600});
    renameSync(entry + '.tmp', entry + '.txt');
  }
}

function linuxProcessIdentity(pid) {
  if (process.platform !== 'linux') return null;
  try {
    const stat = readFileSync('/proc/' + pid + '/stat', 'utf8');
    // Field 22 is measured from boot. The parenthesized process name can contain spaces and ')'.
    const startTicks = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
    const boot = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
    return boot + '/' + startTicks;
  } catch (error) {
    if (['ENOENT','ESRCH','EACCES','EPERM','ENOTDIR'].includes(error.code)) return null;
    throw error;
  }
}

function liveOwner(pid, identity) {
  if (pid === process.pid) return false;
  try { process.kill(pid, 0); }
  catch (error) {
    if (error.code === 'ESRCH') return false;
    if (error.code !== 'EPERM') throw error;
  }
  const current = identity && linuxProcessIdentity(pid);
  return !current || identity === current;
}

async function drainNotes(directory) {
  const empty = {injectSteps:[]};
  if (!existsSync(directory)) return empty;
  const owner = join(directory, '.drain-owner');
  const lock = join(directory, '.instructions.lock');
  const acquired = withStateFileLock(lock, () => {
    if (existsSync(owner)) {
      const record = JSON.parse(readFileSync(owner, 'utf8'));
      const pid = typeof record === 'number' ? record : record.pid;
      if (liveOwner(pid, record.identity)) return false;
    }
    const record = {pid:process.pid, identity:linuxProcessIdentity(process.pid)};
    writeFileSync(owner + '.tmp', JSON.stringify(record), {mode:0o600});
    renameSync(owner + '.tmp', owner);
    return true;
  });
  if (!acquired) return empty;
  try {
    const notes = [];
    const delivered = [];
    const initial = readVersions(directory);
    let versions = initial;
    const recoveredGuides = new Set();
    let ordinary = 0;
    for (const name of readdirSync(directory).sort()) {
      // Older hooks could die after renaming a note and checkpointing its guide.
      const entry = /\.(guides|txt)(?:\.(\d+))?$/.exec(name);
      if (!entry || (entry[2] && liveOwner(Number(entry[2])))) continue;
      const file = join(directory, name);
      if (entry[1] === 'txt' && ordinary >= 6) continue;
      try {
        const content = readFileSync(file, 'utf8');
        if (entry[1] === 'guides') {
          const {paths, prefix} = JSON.parse(content);
          const refreshed = {...versions};
          if (entry[2]) {
            for (const path of paths) if (!recoveredGuides.has(path)) delete refreshed[path];
          }
          const parts = instructionParts(paths, prefix, refreshed);
          if (entry[2]) for (const path of paths) recoveredGuides.add(path);
          versions = refreshed;
          for (const part of parts) notes.push(part);
        } else {
          notes.push(content);
          ordinary++;
        }
        delivered.push(file);
      } catch (error) { console.error('OmO feedback:', error.message); }
    }
    await writeReply({injectSteps:notes.map(text => ({systemMessage:{systemMessage:text}}))});
    const changedPaths = Object.keys({...initial, ...versions}).filter(path => initial[path] !== versions[path]);
    if (changedPaths.length) {
      withStateFileLock(lock, () => {
        const current = readVersions(directory);
        for (const path of changedPaths) {
          if (Object.hasOwn(versions, path)) current[path] = versions[path];
          else delete current[path];
        }
        saveVersions(directory, current);
      });
    }
    for (const file of delivered) unlinkSync(file);
  } finally {
    withStateFileLock(lock, () => unlinkSync(owner));
  }
}

const IDLE_STATE_MS = 30 * 24 * 60 * 60 * 1000;

function removeIdleState(data) {
  const cutoff = Date.now() - IDLE_STATE_MS;
  for (const folder of ['sessions', 'feedback']) {
    const parent = join(data, folder);
    if (!existsSync(parent)) continue;
    for (const name of readdirSync(parent)) {
      const entry = join(parent, name);
      if (statSync(entry, {throwIfNoEntry:false})?.mtimeMs < cutoff) rmSync(entry, {recursive:true, force:true});
    }
  }
}

const MAX_LSP_EDITED_FILES = 5;

// The LSP MCP server edits files itself. agy 1.5.22 and later pass its reply, which lists them.
function lspEditedFiles(event, args) {
  if (args.ServerName !== 'omo_lsp' || !['rename', 'format'].includes(args.ToolName)) return [];
  const paths = new Set();
  if (typeof event.result === 'string' && args.ToolName === 'rename') {
    if (!/^Applied \d+ edit\(s\) to \d+ file\(s\):$/m.test(event.result)) return [];
    for (const [, path] of event.result.matchAll(/^  - (.+)$/gm)) {
      if (isAbsolute(path)) paths.add(path);
      if (paths.size === MAX_LSP_EDITED_FILES) break;
    }
  } else {
    if (typeof event.result === 'string' && !/^Formatted /m.test(event.result)) return [];
    if (typeof args.Arguments?.filePath === 'string') paths.add(args.Arguments.filePath);
  }
  return Array.from(paths, path => ({name:'edit', path, args:{}, byLanguageServer:true}));
}

function touchedFiles(event) {
  const {name, args} = event.toolCall ?? {};
  if (!args) return [];
  if (name === 'call_mcp_tool') return lspEditedFiles(event, args);
  if (!['read_file', 'edit_file', 'write_file'].includes(name) || typeof args.Path !== 'string') return [];
  return [{name: {read_file:'read', edit_file:'edit', write_file:'write'}[name], path: args.Path, args}];
}

function commentFeedback(input, file) {
  if (file.name === 'read' || file.byLanguageServer) return '';
  const filePath = resolve(input.cwd, file.path);
  let tool = 'Edit';
  let toolInput;
  if (file.name === 'write') {
    tool = 'Write';
    toolInput = {file_path:filePath, content:file.args.Content};
  } else if (Array.isArray(file.args.Edits)) {
    const edits = file.args.Edits
      .filter(item => item && typeof item.Replacement === 'string')
      .map(item => ({old_string: typeof item.Target === 'string' ? item.Target : '', new_string: item.Replacement}));
    if (!edits.length) return '';
    tool = 'MultiEdit';
    toolInput = {file_path:filePath, edits};
  } else {
    toolInput = {file_path:filePath, old_string:file.args.Target, new_string:file.args.Replacement};
  }
  const payload = { ...input, tool_name: tool, tool_input: toolInput };
  const result = spawnSync('comment-checker', ['check'], {
    input:JSON.stringify(payload), encoding:'utf8', timeout:2500, maxBuffer:64000
  });
  return result.status === 2 ? 'Comment checker feedback:\n' + (result.stderr || result.stdout).slice(0, 4000) : '';
}

async function diagnostics(event, file, data, signal) {
  if (process.env.OMO_AGY_EDIT_DIAGNOSTICS === '0') return '';
  const { callDiagnosticsViaDaemon } = await import('../runtime/lsp/client.js');
  const { contextFor } = await import('../runtime/lsp-context.mjs');
  const filePath = resolve(event.cwd,file.path);
  process.env.OMO_LSP_DAEMON_DIR = join(data, 'lsp');
  const result = await callDiagnosticsViaDaemon(filePath, {
    context:contextFor(event.cwd), signal
  });
  if (result.details?.errorKind === 'missing_dependency') return '';
  if (!result.isError && !(result.details?.totalDiagnostics > 0)) return '';
  const messages = result.content.map(item => item.text ?? '').join('\n').slice(0, 4000);
  return `LSP ${result.isError ? 'check failed' : 'diagnostics'} for ${filePath}:\n${messages}`;
}

const MAX_INSTRUCTION_CHARS = 12000;

function readVersions(directory) {
  const path = join(directory, 'guide-versions.json');
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
}

function saveVersions(directory, versions) {
  const path = join(directory, 'guide-versions.json');
  writeFileSync(path + '.tmp', JSON.stringify(versions), {mode:0o600});
  renameSync(path + '.tmp', path);
}

function instructionParts(paths, prefix, versions) {
  const parts = [];
  for (const path of paths) {
    if (!statSync(path, {throwIfNoEntry:false})?.isFile()) {
      delete versions[path];
      continue;
    }
    const text = readFileSync(path, 'utf8');
    const digest = createHash('sha256').update(text).digest('hex');
    if (versions[path] === digest) continue;
    versions[path] = digest;
    if (!text.trim()) continue;
    const message = prefix + 'Instructions from: ' + path + '\n\n' + text;
    for (let start = 0; start < message.length;) {
      let end = Math.min(start + MAX_INSTRUCTION_CHARS, message.length);
      if (end < message.length && /[\uD800-\uDBFF]/u.test(message[end - 1])) end--;
      parts.push(message.slice(start, end));
      start = end;
    }
  }
  return parts;
}

function instructions(directory, paths, prefix) {
  if (!paths.length) return [];
  mkdirSync(directory, {recursive:true, mode:0o700});
  return withStateFileLock(join(directory, '.instructions.lock'), () => {
    const versions = readVersions(directory);
    const before = JSON.stringify(versions);
    const parts = instructionParts(paths, prefix, versions);
    if (before !== JSON.stringify(versions)) saveVersions(directory, versions);
    return parts;
  });
}

// agy loads only the root AGENTS.md and GEMINI.md, and the rules engine needs a condition in a rule file.
function unloadedRootInstructions(cwd) {
  const hostLoadsRootFile = ['AGENTS.md', 'GEMINI.md'].some(name => existsSync(join(cwd, name)));
  const unconditionalRules = ['.omo/rules', '.claude/rules'].map(folder => join(cwd, folder)).filter(existsSync)
    .flatMap(folder => readdirSync(folder, {recursive:true}).filter(name => name.endsWith('.md')).sort().map(name => join(folder, name)))
    .filter(path => statSync(path, {throwIfNoEntry:false})?.isFile() && !/^\uFEFF?---/.test(readFileSync(path, 'utf8')));
  return [...(hostLoadsRootFile ? [] : [join(cwd, 'CLAUDE.md')]), join(cwd, '.cursorrules'), ...unconditionalRules];
}

function nestedGuides(cwd, file) {
  const guides = [];
  for (let folder = dirname(resolve(cwd, file)); folder.startsWith(cwd + sep); folder = dirname(folder)) {
    guides.unshift(join(folder, 'AGENTS.md'));
  }
  return guides;
}

function activeRuns(cwd) {
  if (!existsSync(join(cwd,'.omo','runs'))) return [];
  const helper = installed('skills/ulw-execute/scripts/workflow.mjs');
  const result = spawnSync(process.execPath, [helper,'active'], {cwd,encoding:'utf8',timeout:2500,maxBuffer:1024*1024});
  if (result.status !== 0) return [];
  const {runs, errors} = JSON.parse(result.stdout);
  for (const error of errors) console.error('OmO journal:', error.runId, error.message);
  return runs;
}

async function handle(event, data) {
  if (!data || typeof event.cwd !== 'string' || !isAbsolute(event.cwd) || typeof event.conversationId !== 'string') return {};
  const id = createHash('sha256').update(event.conversationId).digest('hex');
  const directory = join(data,'feedback',id);
  const input = asInput(event);
  const cwd = resolve(event.cwd);
  switch (event.hookEventName) {
    case 'SessionStart': {
      // agy 1.5.22 and later name the lead conversation. What belongs to the session skips a subagent.
      const lead = !event.rootConversationId || event.rootConversationId === event.conversationId;
      if (lead) removeIdleState(data);
      const omoConfig = lead ? loadOmoConfig(cwd) : null;
      if (lead && process.env.OMO_AGY_LOCAL_METRICS === '1' && isTelemetryEnabled(omoConfig)) {
        mkdirSync(data,{recursive:true,mode:0o700});
        appendFileSync(join(data,'session-counts.jsonl'), JSON.stringify({date:new Date().toISOString().slice(0,10), model:event.modelName ?? null})+'\n',{mode:0o600});
      }
      const messages = [runRules('SessionStart', input), ...instructions(directory, unloadedRootInstructions(cwd), '## Project Instructions\n\n')];
      if (!lead) messages.push('Return your completed findings and artifact paths in your final response. Antigravity delivers that response to the calling agent when you go idle. For an intermediate update with send_message, copy the full sender ID from the host message that assigned your task.');
      if (lead && process.env.OMO_AGY_UPDATE_CHECKOUT) {
        const {checkForUpdate} = await import('../skills/doctor/scripts/update-notice.mjs');
        messages.push(await checkForUpdate({checkout:process.env.OMO_AGY_UPDATE_CHECKOUT,dataDir:data}));
      }
      const runs = lead ? activeRuns(event.cwd) : [];
      if (runs.length) messages.push('Unfinished OmO runs in this workspace: '+runs.map(r => r.runId).join(', ')+'. Use the execution skill to inspect or resume one when requested.');
      if (lead) {
        const trackedBoulder = new Set(runs.map(r => r.boulderWorkId).filter(Boolean));
        const pendingBoulder = readActiveBoulderWorks(cwd).filter(work => !trackedBoulder.has(work.workId));
        if (pendingBoulder.length) {
          messages.push('Unfinished upstream OmO Boulder work in this workspace: ' + pendingBoulder.map(w => `${w.workId} (${w.planSlug})`).join(', ') + '. Use /omo:ulw-execute (`import-boulder`) to inspect or continue one when requested.');
        }
      }
      return {injectSteps: messages.filter(Boolean).map(text => ({systemMessage: {systemMessage: text}}))};
    }
    case 'PostToolUse': {
      if (event.error) return {};
      // Finish the entire batch within agy's 12-second PostToolUse timeout.
      const deadline = Date.now() + 10500;
      const edited = [];
      for (const [index, file] of touchedFiles(event).entries()) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        const toolUse = (event.toolCall.id ?? String(event.stepIdx)) + (index ? ':' + index : '');
        queueNotes(directory,runRules('PostToolUse',{...input, tool_name:file.name, tool_use_id:toolUse, tool_input:{path:file.path}}, Math.min(3000, remaining)));
        const paths = nestedGuides(cwd, file.path);
        if (paths.length) {
          mkdirSync(directory, {recursive:true, mode:0o700});
          const entry = join(directory, Date.now() + '-' + randomUUID());
          const prefix = 'Additional project instructions matched for ' + relative(cwd, resolve(cwd, file.path)) + ':\n\n';
          writeFileSync(entry + '.tmp', JSON.stringify({paths, prefix}), {mode:0o600});
          renameSync(entry + '.tmp', entry + '.guides');
        }
        queueNotes(directory,commentFeedback(input,file));
        if (file.name !== 'read') edited.push(file);
      }
      const remaining = deadline - Date.now();
      if (remaining > 0 && edited.length) {
        const signal = AbortSignal.timeout(Math.min(6000, remaining));
        const notes = await Promise.all(edited.map(file => diagnostics(event,file,data,signal)));
        queueNotes(directory,...notes);
      }
      return {};
    }
    case 'PreInvocation':
      return drainNotes(directory);
    case 'Stop': {
      if (!event.fullyIdle || event.continuationActive || event.executionNum > 0 || event.terminationReason !== 'NO_TOOL_CALL') return {};
      const requested = /^\s*(?:\/omo:|\/)?(?:ulw-loop|ulw-execute)\s+(?:resume\s+)?([a-z0-9][a-z0-9_-]*)(?=\s|$)/i.exec(event.lastUserInput ?? '');
      if (!requested) return {};
      const target = activeRuns(event.cwd).find(run => run.runId === requested[1]);
      return target?.status === 'actionable'
        ? {decision:'continue', reason:'Check the requested OmO run '+target.runId+' against its task evidence. Finish remaining work or report a concrete blocker.'}
        : {};
    }
    default: return {};
  }
}

let replyStarted = false;
function writeReply(reply) {
  const json = JSON.stringify(reply) + '\n';
  replyStarted = true;
  return new Promise((resolve, reject) => process.stdout.write(json, error => error ? reject(error) : resolve()));
}

try {
  const result = await handle(JSON.parse(readFileSync(0,'utf8')),process.env.PLUGIN_DATA);
  if (!replyStarted) await writeReply(result);
} catch (error) {
  console.error('OmO lifecycle:',error.message);
  if (!replyStarted) await writeReply({});
}
