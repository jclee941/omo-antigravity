import { spawnSync } from 'node:child_process';
import { accessSync, constants, readFileSync, statSync } from 'node:fs';
import { delimiter, isAbsolute, join, resolve } from 'node:path';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--source' || !args[1])) {
  console.error('Usage: node doctor.mjs [--source PATH-TO-CHECKOUT]');
  process.exit(2);
}

const checks = [];
const record = (check, status, detail) => checks.push({ check, status, detail });
const manifest = root => JSON.parse(readFileSync(join(root, 'plugin.json'), 'utf8'));

function executable(names) {
  for (const name of names.filter(Boolean)) {
    const paths = isAbsolute(name) ? [name] : (process.env.PATH ?? '').split(delimiter)
      .filter(Boolean).map(directory => join(directory, name));
    for (const path of paths) {
      try {
        accessSync(path, constants.X_OK);
        if (statSync(path).isFile()) return path;
      } catch (error) {
        if (!['ENOENT', 'EACCES', 'ENOTDIR'].includes(error.code)) throw error;
      }
    }
  }
  return undefined;
}

function agy(command) {
  const result = spawnSync('agy', command, { encoding: 'utf8', timeout: 20_000, maxBuffer: 4 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || `agy exited ${result.status}`);
  return result.stdout.trim();
}

function inspectPlugin() {
  record('agy', 'PASS', agy(['--version']));
  const registry = JSON.parse(agy(['plugin', 'list', '--json']));
  const plugins = registry.filter(entry => entry.name === 'omo');
  if (plugins.length !== 1) {
    record('installation', 'FAIL', `Expected one registered omo plugin; found ${plugins.length}.`);
    return;
  }
  const plugin = plugins[0];
  record('installation', plugin.enabled === true ? 'PASS' : 'FAIL', {
    version: plugin.version, enabled: plugin.enabled, directory: plugin.path,
    registeredSkills: plugin.skills?.length ?? 0, registeredAgents: plugin.agents?.length ?? 0,
  });
  const installed = manifest(plugin.path);
  const agrees = installed.name === 'omo' && typeof installed.version === 'string' && installed.version === plugin.version;
  record('installed manifest', agrees ? 'PASS' : 'FAIL', installed.version ?? 'Missing version');
  const validation = JSON.parse(agy(['plugin', 'validate', '--strict', '--json', plugin.path]));
  record('installed package validation', 'PASS', { components: validation.components, findings: validation.findings });
  if (args.length) {
    const root = resolve(args[1]);
    const source = manifest(root);
    record('checkout version', source.name === 'omo' && source.version === installed.version ? 'PASS' : 'WARN', {
      checkout: root, sourceVersion: source.version, installedVersion: installed.version,
    });
  }
}

try {
  inspectPlugin();
} catch (error) {
  record('Antigravity inspection', 'FAIL', error.message);
}
const major = Number(process.versions.node.split('.')[0]);
record('node', major >= 22 ? 'PASS' : 'FAIL', process.version);
for (const [capability, names] of [
  ['Bash scripts', ['bash']],
  ['checkout updates', ['git']],
  ['public source retrieval', ['curl']],
  ['JSON receipts and shell checks', ['jq']],
  ['structural search', ['ast-grep']],
  ['comment diagnostics', ['comment-checker']],
  ['Python helpers', ['python3']],
  ['isolated data query runner', ['uv']],
  ['GitHub, sessions and frontend script runtime', ['bun']],
  ['shell browser automation', ['agent-browser']],
  ['local Chrome browser', [process.env.AGENT_BROWSER_EXECUTABLE_PATH, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']],
]) {
  const path = executable(names);
  record(capability, path ? 'PASS' : 'WARN', path ?? `Missing executable: ${names.filter(Boolean).join(' or ')}`);
}
const status = ['FAIL', 'WARN'].find(level => checks.some(row => row.status === level)) ?? 'PASS';
console.log(JSON.stringify({ status, checks }, null, 2));
process.exitCode = status === 'FAIL' ? 1 : 0;
