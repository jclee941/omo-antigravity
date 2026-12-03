import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { isTelemetryEnabled, isUltraworkEnabled, loadOmoConfig, parseJsonc, stripJsonc } from '../runtime/omo-config.mjs';
import { contextFor } from '../runtime/lsp-context.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const hasBun = spawnSync('bun', ['--version']).status === 0;
const hasClangd = spawnSync('clangd', ['--version']).status === 0;

function tempDir(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('omo-config parses JSONC safely without mangling URLs, strings, or trailing commas', t => {
  const raw = `{
    // Leading line comment
    "$schema": "https://example.com/path/*not-a-comment*/file.json",
    "note": "contains // slashes and \\"quotes\\"",
    /* Multi-line
       block comment */
    "telemetry": {
      "enabled": false,
    },
    "disabled_skills": [
      "ultrawork",
    ],
  }`;
  const parsed = parseJsonc(raw);
  assert.equal(parsed.$schema, 'https://example.com/path/*not-a-comment*/file.json');
  assert.equal(parsed.note, 'contains // slashes and "quotes"');
  assert.equal(parsed.telemetry.enabled, false);
  assert.deepEqual(parsed.disabled_skills, ['ultrawork']);
  assert.doesNotMatch(stripJsonc(raw), /Leading line comment|block comment/);

  const dir = tempDir(t, 'omo-cfg-');
  const home = join(dir, 'home');
  const cwd = join(dir, 'proj');
  mkdirSync(join(home, '.omo'), { recursive: true });
  mkdirSync(join(cwd, '.omo'), { recursive: true });

  writeFileSync(join(home, '.omo', 'omo.jsonc'), JSON.stringify({
    telemetry: { enabled: false },
    disabled_skills: ['alpha'],
    enabled_skills: ['ultrawork', 'beta', 'gamma'],
    keyword_detector: { enabled_expansions: ['ultrawork', 'team'] },
  }));
  writeFileSync(join(cwd, '.omo', 'omo.jsonc'), JSON.stringify({
    enabled_skills: ['ultrawork', 'gamma'],
    '[native]': {
      telemetry: { enabled: true },
      disabled_skills: ['beta'],
      keyword_detector: { disabled_keywords: ['team'] },
    },
  }));

  const cfg = loadOmoConfig(cwd, { homeDir: home });
  assert.equal(isTelemetryEnabled(cfg), true);
  assert.equal(isUltraworkEnabled(cfg), true);
  assert.deepEqual(cfg.disabledSkills.sort(), ['alpha', 'beta']);
  assert.deepEqual(cfg.enabledSkills.sort(), ['gamma', 'ultrawork']);
  assert.deepEqual(cfg.keywordDetector.disabledKeywords, ['team']);
  assert.deepEqual(cfg.keywordDetector.enabledExpansions.sort(), ['team', 'ultrawork']);
});

test('lsp-context preserves .omo primary priority and falls back to upstream .codex/.omo user configs', t => {
  const dir = tempDir(t, 'omo-lsp-ctx-');
  const home = join(dir, 'home');
  const cwd = join(dir, 'proj');
  mkdirSync(cwd, { recursive: true });

  const initial = contextFor(cwd, home);
  assert.deepEqual(initial.projectConfigPaths, [
    join(cwd, '.omo', 'lsp-client.json'),
    join(cwd, '.codex', 'lsp-client.json'),
  ]);
  assert.equal(initial.userConfigPath, join(home, '.gemini', 'config', 'lsp-client.json'));

  mkdirSync(join(home, '.codex'), { recursive: true });
  writeFileSync(join(home, '.codex', 'lsp-client.json'), '{}');
  assert.equal(contextFor(cwd, home).userConfigPath, join(home, '.codex', 'lsp-client.json'));

  mkdirSync(join(home, '.omo'), { recursive: true });
  writeFileSync(join(home, '.omo', 'lsp-client.json'), '{}');
  assert.equal(contextFor(cwd, home).userConfigPath, join(home, '.omo', 'lsp-client.json'));

  mkdirSync(join(home, '.gemini', 'config'), { recursive: true });
  writeFileSync(join(home, '.gemini', 'config', 'lsp-client.json'), '{}');
  assert.equal(contextFor(cwd, home).userConfigPath, join(home, '.gemini', 'config', 'lsp-client.json'));

  if (process.platform !== 'win32') {
    const outside = join(dir, 'outside');
    mkdirSync(outside, { recursive: true });
    symlinkSync(outside, join(cwd, '.codex'));
    assert.deepEqual(contextFor(cwd, home).projectConfigPaths, [
      join(cwd, '.omo', 'lsp-client.json'),
    ]);

    // Primary .omo path must remain unfiltered so outside-workspace validation still rejects it.
    symlinkSync(outside, join(cwd, '.omo'));
    assert.deepEqual(contextFor(cwd, home).projectConfigPaths, [
      join(cwd, '.omo', 'lsp-client.json'),
    ]);
  }
});

test('omo_lsp MCP applies upstream .codex project and ~/.omo user config fallbacks across workspace roots', async t => {
  const dir = tempDir(t, 'omo-lsp-mcp-fb-');
  const home = join(dir, 'home');
  const ws = join(dir, 'ws');
  const daemonDir = join(dir, 'daemon');
  mkdirSync(join(home, '.omo'), { recursive: true });
  mkdirSync(join(ws, '.codex'), { recursive: true });
  mkdirSync(daemonDir, { recursive: true });

  writeFileSync(join(home, '.omo', 'lsp-client.json'), JSON.stringify({
    lsp: {
      'custom-omo-user': { command: [process.execPath, '-v'], extensions: ['.omouser'] },
    },
  }));
  writeFileSync(join(ws, '.codex', 'lsp-client.json'), JSON.stringify({
    lsp: {
      pyright: { priority: 100, extensions: ['.py', '.codexproj'] },
    },
  }));

  const child = spawn(process.execPath, [join(root, 'runtime/lsp/cli.js'), 'mcp'], {
    env: {
      ...process.env,
      HOME: home,
      OMO_LSP_DAEMON_DIR: daemonDir,
      LSP_TOOLS_MCP_PROJECT_CONFIG: '.omo/lsp-client.json',
      LSP_TOOLS_MCP_USER_CONFIG: '.gemini/config/lsp-client.json',
      LSP_TOOLS_MCP_INSTALL_DECISIONS: '.gemini/config/lsp-install-decisions.json',
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  t.after(() => {
    child.kill();
    try {
      const owner = JSON.parse(readFileSync(join(daemonDir, 'v0.1.0', 'daemon.owner'), 'utf8'));
      if (typeof owner?.pid === 'number') {
        try { process.kill(owner.pid, 'SIGTERM'); } catch {}
      }
      if (typeof owner?.endpoint?.path === 'string' && owner.endpoint.path.startsWith('/tmp/omo-lsp-')) {
        rmSync(dirname(owner.endpoint.path), { recursive: true, force: true });
      }
    } catch {}
  });

  const rl = createInterface({ input: child.stdout });
  const send = msg => child.stdin.write(JSON.stringify(msg) + '\n');
  const statusText = await new Promise((resolveStatus, rejectStatus) => {
    const timer = setTimeout(() => rejectStatus(new Error('omo_lsp MCP status timed out')), 10000);
    rl.on('line', line => {
      const msg = JSON.parse(line);
      if (msg.method === 'roots/list') {
        send({ jsonrpc: '2.0', id: msg.id, result: { roots: [{ uri: 'file://' + ws, name: 'ws' }] } });
        return;
      }
      if (msg.id === 1) {
        send({ jsonrpc: '2.0', method: 'notifications/initialized' });
        send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'status', arguments: {} } });
      } else if (msg.id === 2) {
        clearTimeout(timer);
        resolveStatus(msg.result?.content?.[0]?.text ?? '');
      }
    });
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: { roots: {} }, clientInfo: { name: 'test', version: '1' } },
    });
  });

  assert.match(statusText, /custom-omo-user:.*source=user;.*\.omouser/);
  assert.match(statusText, /pyright:.*source=project;.*\.codexproj/);

  // A workspace whose .codex directory is symlinked outside the workspace must still work with its valid primary .omo/lsp-client.json.
  if (process.platform !== 'win32') {
    const wsUnsafeCodex = join(dir, 'ws-unsafe-codex');
    const outside = join(dir, 'outside-codex');
    mkdirSync(join(wsUnsafeCodex, '.omo'), { recursive: true });
    mkdirSync(outside, { recursive: true });
    symlinkSync(outside, join(wsUnsafeCodex, '.codex'));
    writeFileSync(join(wsUnsafeCodex, '.omo', 'lsp-client.json'), JSON.stringify({
      lsp: {
        pyright: { priority: 100, extensions: ['.py', '.omoproj'] },
      },
    }));
    const probeFile = join(wsUnsafeCodex, 'probe.txt');
    writeFileSync(probeFile, 'hello\n');

    const child2 = spawn(process.execPath, [join(root, 'runtime/lsp/cli.js'), 'mcp'], {
      cwd: wsUnsafeCodex,
      env: {
        ...process.env,
        HOME: home,
        OMO_LSP_DAEMON_DIR: daemonDir,
        LSP_TOOLS_MCP_PROJECT_CONFIG: '.omo/lsp-client.json',
        LSP_TOOLS_MCP_USER_CONFIG: '.gemini/config/lsp-client.json',
        LSP_TOOLS_MCP_INSTALL_DECISIONS: '.gemini/config/lsp-install-decisions.json',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    t.after(() => child2.kill());

    const rl2 = createInterface({ input: child2.stdout });
    const send2 = msg => child2.stdin.write(JSON.stringify(msg) + '\n');
    const statusText2 = await new Promise((resolveStatus, rejectStatus) => {
      const timer = setTimeout(() => rejectStatus(new Error('omo_lsp MCP status (unsafe .codex) timed out')), 10000);
      rl2.on('line', line => {
        const msg = JSON.parse(line);
        if (msg.method === 'roots/list') {
          send2({ jsonrpc: '2.0', id: msg.id, result: { roots: [{ uri: 'file://' + wsUnsafeCodex, name: 'ws-unsafe-codex' }] } });
          return;
        }
        if (msg.id === 1) {
          send2({ jsonrpc: '2.0', method: 'notifications/initialized' });
          send2({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'status', arguments: {} } });
        } else if (msg.id === 2) {
          clearTimeout(timer);
          if (msg.error || msg.result?.isError) {
            rejectStatus(new Error(JSON.stringify(msg)));
          } else {
            resolveStatus(msg.result?.content?.[0]?.text ?? '');
          }
        }
      });
      send2({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26', capabilities: { roots: {} }, clientInfo: { name: 'test', version: '1' } },
      });
    });
    assert.match(statusText2, /pyright:.*source=project;.*\.omoproj/);

    // Direct daemon client using contextFor() must also succeed when .codex escapes cwd, and still reject when .omo escapes cwd.
    const { callToolViaDaemon } = await import('../runtime/lsp/client.js');
    const prevDaemonDir = process.env.OMO_LSP_DAEMON_DIR;
    process.env.OMO_LSP_DAEMON_DIR = daemonDir;
    try {
      const directStatus = await callToolViaDaemon('status', {}, { context: contextFor(wsUnsafeCodex, home) });
      assert.equal(directStatus.isError, false);
      assert.match(directStatus.content.map(part => part.text).join('\n'), /pyright:.*source=project;.*\.omoproj/);

      const wsUnsafeOmo = join(dir, 'ws-unsafe-omo');
      mkdirSync(wsUnsafeOmo, { recursive: true });
      symlinkSync(outside, join(wsUnsafeOmo, '.omo'));
      await assert.rejects(
        callToolViaDaemon('status', {}, { context: contextFor(wsUnsafeOmo, home) }),
        /Project LSP config path must be inside cwd/,
      );
    } finally {
      if (prevDaemonDir === undefined) delete process.env.OMO_LSP_DAEMON_DIR;
      else process.env.OMO_LSP_DAEMON_DIR = prevDaemonDir;
    }
  }
});

test('LSP client reuses a live legacy owner socket across TMPDIRs and ignores dead or non-socket owners', {
  skip: process.platform === 'win32',
}, async t => {
  const dir = tempDir(t, 'omo-lsp-owner-');
  const longBase = join(dir, 'profile-' + 'x'.repeat(85), 'lsp');
  const versionDir = join(longBase, 'v0.1.0');
  mkdirSync(versionDir, { recursive: true });

  // 1. Live Unix socket server on a legacy per-run path: client should connect to it (getting auth failure or ping),
  //    NOT attempt to reach a different TMPDIR socket path.
  const legacySockDir = mkdtempSync('/tmp/omo-leg-');
  const legacySock = join(legacySockDir, 'daemon.sock');
  let sawConnection = false;
  const server = createServer(conn => {
    sawConnection = true;
    conn.end(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { ok: true } }) + '\n');
  });
  await new Promise(resolveListen => server.listen(legacySock, resolveListen));
  t.after(() => {
    server.close();
    rmSync(legacySockDir, { recursive: true, force: true });
  });

  writeFileSync(join(versionDir, 'daemon.auth'), 'test-token\n');
  writeFileSync(join(versionDir, 'daemon.owner'), JSON.stringify({
    pid: process.pid,
    nonce: 'test-nonce',
    startedAt: new Date().toISOString(),
    endpoint: { kind: 'unix', path: legacySock },
  }));

  const probeScript = `
    import { callToolViaDaemon } from ${JSON.stringify(new URL('../runtime/lsp/client.js', import.meta.url).href)};
    try {
      await callToolViaDaemon('status', {}, {
        context: {
          cwd: ${JSON.stringify(dir)},
          projectConfigPaths: [${JSON.stringify(join(dir, '.omo', 'lsp-client.json'))}],
          userConfigPath: ${JSON.stringify(join(dir, 'user-lsp.json'))},
          installDecisionsPath: ${JSON.stringify(join(dir, 'decisions.json'))},
          capabilities: { installDecisionTool: true },
        },
        signal: AbortSignal.timeout(1500),
      });
    } catch (error) {
      console.log(error.message);
    }
  `;
  const otherTmp = join(dir, 'run-other-tmp');
  mkdirSync(otherTmp, { recursive: true });
  const liveRun = await new Promise((resolveRun, rejectRun) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', probeScript], {
      env: { ...process.env, OMO_LSP_DAEMON_DIR: longBase, TMPDIR: otherTmp },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', rejectRun);
    child.on('close', status => resolveRun({ status, stdout, stderr }));
  });
  assert.equal(liveRun.status, 0, liveRun.stderr);
  assert.equal(sawConnection, true, 'expected LSP client to connect to the live owner socket');

  // 2. Non-socket regular file in daemon.owner must NOT be reused; fallback uses /tmp/omo-lsp-<ver>-<digest>/daemon.sock.
  const regularFile = join(legacySockDir, 'not-a-socket');
  writeFileSync(regularFile, 'plain file');
  writeFileSync(join(versionDir, 'daemon.owner'), JSON.stringify({
    pid: process.pid,
    nonce: 'test-nonce-2',
    startedAt: new Date().toISOString(),
    endpoint: { kind: 'unix', path: regularFile },
  }));
  const noopCli = join(dir, 'noop-daemon.mjs');
  writeFileSync(noopCli, 'process.exit(0);\n');
  const rejected = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { callToolViaDaemon } from ${JSON.stringify(new URL('../runtime/lsp/client.js', import.meta.url).href)};
    const res = await callToolViaDaemon('diagnostics', { filePath: ${JSON.stringify(join(dir, 'a.c'))}, severity: 'all' }, {
      context: {
        cwd: ${JSON.stringify(dir)},
        projectConfigPaths: [${JSON.stringify(join(dir, '.omo', 'lsp-client.json'))}],
        userConfigPath: ${JSON.stringify(join(dir, 'user-lsp.json'))},
        installDecisionsPath: ${JSON.stringify(join(dir, 'decisions.json'))},
        capabilities: { installDecisionTool: true },
      },
      signal: AbortSignal.timeout(600),
    });
    console.log(res.content.map(item => item.text).join('\\n'));
  `], {
    encoding: 'utf8',
    env: {
      ...process.env,
      OMO_LSP_DAEMON_DIR: longBase,
      OMO_LSP_DAEMON_CLI: noopCli,
      OMO_LSP_DAEMON_VERSION: '0.1.0',
      TMPDIR: otherTmp,
    },
  });
  assert.doesNotMatch(rejected.stdout, /not-a-socket/);
  assert.match(rejected.stdout, /\/tmp\/omo-lsp-0\.1\.0-[0-9a-f]{16}\/daemon\.sock/);
});

test('verify-lsp honors OMO_LSP_DAEMON_DIR > PLUGIN_DATA/lsp precedence', {
  skip: !hasClangd && 'requires clangd',
}, t => {
  const dir = tempDir(t, 'omo-verify-lsp-');
  const cwd = join(dir, 'ws');
  const pluginData = join(dir, 'pdata');
  mkdirSync(cwd, { recursive: true });
  mkdirSync(pluginData, { recursive: true });
  const cFile = join(cwd, 'ok.c');
  writeFileSync(cFile, 'int main(void) { return 0; }\n');

  const cleanDaemon = base => {
    try {
      const owner = JSON.parse(readFileSync(join(base, 'v0.1.0', 'daemon.owner'), 'utf8'));
      if (typeof owner?.pid === 'number') {
        try { process.kill(owner.pid, 'SIGTERM'); } catch {}
      }
      if (typeof owner?.endpoint?.path === 'string' && owner.endpoint.path.startsWith('/tmp/omo-lsp-')) {
        rmSync(dirname(owner.endpoint.path), { recursive: true, force: true });
      }
    } catch {}
  };
  t.after(() => cleanDaemon(join(pluginData, 'lsp')));

  const verifyScript = join(root, 'skills/lsp-setup/scripts/verify-lsp.mjs');
  const env = { ...process.env, HOME: dir, PLUGIN_DATA: pluginData };
  delete env.OMO_LSP_DAEMON_DIR;
  const run = spawnSync(process.execPath, [verifyScript, 'ok.c'], { cwd, encoding: 'utf8', env });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /LSP roundtrip succeeded/);
  assert.equal(existsSync(join(pluginData, 'lsp', 'v0.1.0', 'daemon.auth')), true);
  assert.equal(existsSync(join(dir, '.gemini', 'config', 'omo-lsp-daemon')), false);
});

test('git-bash MCP handles initialize, tools/list, and diagnose/which_bash calls', async t => {
  const child = spawn(process.execPath, [join(root, 'runtime/git-bash/cli.mjs'), 'mcp'], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  t.after(() => child.kill());

  const rl = createInterface({ input: child.stdout });
  const send = msg => child.stdin.write(JSON.stringify(msg) + '\n');
  const replies = new Map();
  const done = new Promise((resolveDone, rejectDone) => {
    const timer = setTimeout(() => rejectDone(new Error('git-bash MCP timed out')), 5000);
    rl.on('line', line => {
      const msg = JSON.parse(line);
      if (msg.id !== undefined) replies.set(msg.id, msg);
      if (replies.size === 3) {
        clearTimeout(timer);
        resolveDone();
      }
    });
  });

  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'diagnose', arguments: {} } });
  await done;

  assert.equal(replies.get(1).result.serverInfo.name.length > 0, true);
  const toolNames = replies.get(2).result.tools.map(tool => tool.name).sort();
  assert.deepEqual(toolNames, ['diagnose', 'which_bash']);
  const diag = JSON.parse(replies.get(3).result.content[0].text);
  assert.equal(diag.platform, process.platform);
  if (process.platform !== 'win32') assert.equal(diag.enabled, false);
});

test('packaged skills, agents, hooks, MCP config, and install/doctor lists uphold upstream adaptation invariants', () => {
  const lock = JSON.parse(readFileSync(join(root, 'upstream.lock.json'), 'utf8'));
  const expectedSkills = [...Object.keys(lock.skills), ...lock.hostSkills].sort();
  const actualSkills = readdirSync(join(root, 'skills'), { withFileTypes: true })
    .filter(e => e.isDirectory()).map(e => e.name).sort();
  assert.deepEqual(actualSkills, expectedSkills);

  for (const skill of actualSkills) {
    const skillPath = join(root, 'skills', skill, 'SKILL.md');
    const size = statSync(skillPath).size;
    assert.ok(size <= 24000, `${skill}/SKILL.md exceeds 24KB loader limit (${size}B)`);
    const text = readFileSync(skillPath, 'utf8');
    assert.ok(text.split('\n').includes(`name: ${skill}`), `frontmatter name mismatch in ${skill}`);
    const noFence = text.replace(/```[\s\S]*?```/g, '');
    for (const match of noFence.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const target = match[1].trim().split('#')[0].split('?')[0];
      if (!target || /^(?:https?:|mailto:|#|<)/i.test(target) || target.startsWith('/')) continue;
      const resolved = resolve(dirname(skillPath), target);
      assert.equal(existsSync(resolved), true, `broken relative link in skills/${skill}/SKILL.md -> ${match[1]}`);
    }
  }

  const unadaptedLsp = /\b(?:lsp_diagnostics|lsp_goto_definition|lsp_find_references|lsp_symbols|lsp_prepare_rename|lsp_rename)\b/;
  const retiredTools = new Set(['grep_search', 'list_dir', 'find_by_name', 'read_url_content']);
  const agentFiles = readdirSync(join(root, 'agents')).filter(f => f.endsWith('.md')).sort();
  assert.equal(agentFiles.length, 20);
  for (const file of agentFiles) {
    const text = readFileSync(join(root, 'agents', file), 'utf8');
    const [fm, ...rest] = text.split('\n---\n');
    const body = rest.join('\n---\n');
    assert.equal(unadaptedLsp.test(body), false, `unadapted lsp_* tool reference in agents/${file}`);
    const tools = [...(fm.split('\ntools:\n')[1] ?? '').matchAll(/^  - (.+)$/gm)].map(m => m[1].trim());
    assert.deepEqual(tools.filter(tool => retiredTools.has(tool)), [], `retired tool in agents/${file}`);
    if (/^subagent:\s*true$/m.test(fm)) {
      assert.match(fm, /^inheritCustomizations:\s*true$/m, `subagent ${file} should inherit customizations`);
      assert.match(fm, /^inheritMcp:\s*false$/m, `subagent ${file} should not inherit user MCPs`);
    }
  }
  assert.equal(unadaptedLsp.test(readFileSync(join(root, 'skills/init-deep/references/map-reduce.md'), 'utf8')), false);

  const hooksJson = JSON.parse(readFileSync(join(root, 'hooks.json'), 'utf8'));
  const hookCommands = JSON.stringify(hooksJson).match(/\.\/hooks\/[a-z0-9_.-]+\.mjs/g) ?? [];
  assert.ok(hookCommands.length >= 2);
  for (const rel of hookCommands) assert.equal(existsSync(join(root, rel)), true, `missing hook target ${rel}`);

  const mcpJson = JSON.parse(readFileSync(join(root, 'mcp_config.json'), 'utf8'));
  for (const server of Object.values(mcpJson.mcpServers)) {
    for (const arg of server.args ?? []) {
      if (arg.startsWith('${PLUGIN_ROOT}/')) {
        const rel = arg.slice('${PLUGIN_ROOT}/'.length);
        assert.equal(existsSync(join(root, rel)), true, `missing MCP runtime target ${rel}`);
      }
    }
  }

  const installSh = readFileSync(join(root, 'scripts/install.sh'), 'utf8');
  const doctorMjs = readFileSync(join(root, 'skills/doctor/scripts/doctor.mjs'), 'utf8');
  for (const entry of ['plugin.json', 'upstream.lock.json', 'README.md', 'README.ko.md', 'README.ja.md', 'README.zh-cn.md', 'agents', 'skills', 'rules', 'runtime', 'mcp_config.json', 'hooks.json', 'licenses', 'docs', 'ultrawork.mjs', 'lifecycle.mjs']) {
    assert.ok(installSh.includes(entry), `install.sh missing ${entry}`);
    assert.ok(doctorMjs.includes(entry), `doctor.mjs PACKAGED missing ${entry}`);
  }

  const slugify = heading => heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-');
  const anchorsCache = new Map();
  const anchorsFor = file => {
    if (!anchorsCache.has(file)) {
      const set = new Set();
      for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const match = /^#{1,6}\s+(.+)$/.exec(line);
        if (match) set.add(slugify(match[1]));
      }
      anchorsCache.set(file, set);
    }
    return anchorsCache.get(file);
  };
  const docFiles = [
    'README.md', 'README.ko.md', 'README.ja.md', 'README.zh-cn.md',
    'docs/compatibility.md', 'docs/upstream-agents.md',
    'docs/ko/compatibility.md', 'docs/ko/upstream-agents.md',
    'docs/ja/compatibility.md', 'docs/ja/upstream-agents.md',
    'docs/zh-cn/compatibility.md', 'docs/zh-cn/upstream-agents.md',
  ];
  for (const relDoc of docFiles) {
    const absDoc = join(root, relDoc);
    assert.equal(existsSync(absDoc), true, `missing localized doc ${relDoc}`);
    const noFence = readFileSync(absDoc, 'utf8').replace(/```[\s\S]*?```/g, '');
    for (const match of noFence.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const href = match[1].trim();
      if (!href || /^(?:https?:|mailto:|#|<)/i.test(href) || href.startsWith('/')) continue;
      const [relTarget, hash] = href.split('#');
      const resolved = resolve(dirname(absDoc), relTarget);
      assert.equal(existsSync(resolved), true, `broken relative link in ${relDoc} -> ${href}`);
      if (hash) {
        assert.equal(statSync(resolved).isFile(), true, `anchor target is not a file in ${relDoc} -> ${href}`);
        assert.equal(anchorsFor(resolved).has(hash), true, `broken anchor in ${relDoc} -> ${href}`);
      }
    }
  }
});

test('coding-agent-sessions and omo-relay auto-discover T3 Code Antigravity ACP stores alongside agy CLI', {
  skip: !hasBun && 'requires bun',
}, t => {
  const dir = tempDir(t, 'omo-sessions-t3-');
  const home = join(dir, 'home');
  const cliLogs = join(home, '.gemini/antigravity-cli/brain/cli-session-1/.system_generated/logs');
  const t3Logs = join(home, '.t3/userdata/providers/antigravity/profilehash01/antigravity-acp/brain/t3-session-2/.system_generated/logs');
  const extraRoot = join(dir, 'extra-store');
  const extraLogs = join(extraRoot, 'antigravity-acp/brain/extra-session-3/.system_generated/logs');
  for (const p of [cliLogs, t3Logs, extraLogs]) mkdirSync(p, { recursive: true });

  const row = (text) => JSON.stringify({ step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', status: 'DONE', created_at: '2026-12-03T01:00:00Z', content: text }) + '\n';
  writeFileSync(join(cliLogs, 'transcript_full.jsonl'), row('hello from agy cli'));
  writeFileSync(join(t3Logs, 'transcript_full.jsonl'), row('hello from t3 acp'));
  writeFileSync(join(extraLogs, 'transcript_full.jsonl'), row('hello from extra root'));

  const casCli = join(root, 'skills/coding-agent-sessions/scripts/cli.ts');
  const env = { ...process.env, HOME: home };

  const listed = spawnSync('bun', [casCli, 'sessions', 'list', '--source', 'agy', '--limit', '10'], { encoding: 'utf8', env });
  assert.equal(listed.status, 0, listed.stderr);
  const ids = JSON.parse(listed.stdout).results.map(r => r.id).sort();
  assert.deepEqual(ids, ['cli-session-1', 't3-session-2']);

  const withExtra = spawnSync('bun', [casCli, 'sessions', 'list', '--source', 'agy', '--root', extraRoot, '--limit', '10'], { encoding: 'utf8', env });
  assert.equal(withExtra.status, 0, withExtra.stderr);
  assert.deepEqual(JSON.parse(withExtra.stdout).results.map(r => r.id).sort(), ['cli-session-1', 'extra-session-3', 't3-session-2']);

  // omo-relay reads the T3 session and reports per-target rejection for a missing ID in input order.
  const relayCli = join(root, 'skills/omo-relay/scripts/local-reads.ts');
  const relay = spawnSync('bun', [relayCli, 't3-session-2', 'missing-session-99'], { encoding: 'utf8', env });
  assert.equal(relay.status, 1);
  const outcomes = JSON.parse(relay.stdout);
  assert.equal(outcomes.length, 2);
  assert.equal(outcomes[0].kind, 'fulfilled');
  assert.equal(outcomes[0].value.thread, 't3-session-2');
  assert.match(JSON.stringify(outcomes[0].value.items), /hello from t3 acp/);
  assert.equal(outcomes[1].kind, 'rejected');

  // Absence of ~/.t3 works cleanly.
  const emptyHome = join(dir, 'no-t3-home');
  mkdirSync(emptyHome, { recursive: true });
  const emptyList = spawnSync('bun', [casCli, 'sessions', 'list', '--source', 'agy', '--limit', '5'], { encoding: 'utf8', env: { ...process.env, HOME: emptyHome } });
  assert.equal(emptyList.status, 0, emptyList.stderr);
  assert.deepEqual(JSON.parse(emptyList.stdout).results, []);
});

test('mass-ulw loads saved DAG definitions from upstream ~/.omo/dags with placeholder substitution', t => {
  const dir = tempDir(t, 'omo-dag-home-');
  const home = join(dir, 'home');
  const cwd = join(dir, 'ws');
  mkdirSync(join(home, '.omo', 'dags'), { recursive: true });
  mkdirSync(cwd, { recursive: true });
  writeFileSync(join(home, '.omo', 'dags', 'audit.json'), JSON.stringify({
    key: 'audit',
    name: 'Audit {{key}} on {{date}}',
    nodes: [
      { id: 'scan', category: 'quick', prompt: 'TASK: Scan {{key}} on {{date}}. DELIVERABLE: report.md. SCOPE: read. VERIFY: exists. STOP WHEN: done.' },
    ],
  }));

  const graphCli = join(root, 'skills/mass-ulw/scripts/graph.mjs');
  const started = spawnSync(process.execPath, [graphCli, 'saved', 'audit', 'run1'], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, HOME: home },
  });
  assert.equal(started.status, 0, started.stderr);
  const state = JSON.parse(started.stdout);
  assert.equal(state.key, 'audit-run1');
  assert.deepEqual(state.ready, ['scan']);
  const begun = spawnSync(process.execPath, [graphCli, 'begin', 'audit-run1', 'scan'], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, HOME: home },
  });
  assert.equal(begun.status, 0, begun.stderr);
  const nodeRun = JSON.parse(begun.stdout);
  assert.match(nodeRun.node.prompt, /Scan audit-run1 on \d{8}\./);
});
