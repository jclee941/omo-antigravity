import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const query = process.argv.slice(2).join(' ').toLowerCase().replace(/^\/omo:/, '').trim();
const registry = JSON.parse(execFileSync('agy', ['plugin', 'list', '--json'], { encoding: 'utf8', timeout: 10000 }));
const plugin = registry.find(row => row.name === 'omo');
if (!plugin) {
  console.log(JSON.stringify({ installed: false, enabled: false, entries: [] }, null, 2));
  process.exit(1);
}
const entries = [];
for (const [kind, names, sourcePath] of [
  ['skill', plugin.skills ?? [], name => join('skills', name, 'SKILL.md')],
  ['agent', plugin.agents ?? [], name => join('agents', name + '.md')],
]) {
  for (const name of names) {
    const source = join(plugin.path, sourcePath(name));
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(source, 'utf8'))?.[1] ?? '';
    const raw = /^description:\s*(.+)$/m.exec(frontmatter)?.[1] ?? '';
    const description = raw.replace(/^"(.*)"$/, '$1');
    entries.push({ kind, name, description, source });
  }
}
for (const [hook, name, description, source] of [
  ['omo-ultrawork', 'ulw:', 'The prompt keyword loads the ultrawork workflow for the first invocation of a user turn.', 'hooks/ultrawork.mjs'],
  ['omo-workspace', 'comment-checker feedback', 'With comment-checker installed, edit feedback is queued for the next invocation.', 'hooks/lifecycle.mjs'],
  ['omo-workspace', 'OmO update available', 'An opted-in checkout is checked for a clean fast-forward with a per-source cooldown.', 'skills/doctor/scripts/update-notice.mjs'],
]) {
  if (plugin.hooks?.includes(hook)) entries.push({ kind: 'plugin notice', name, description, source: join(plugin.path, source) });
}
const matched = entries.filter(row => [row.name, row.description].some(text => text.toLowerCase().includes(query)));
console.log(JSON.stringify({ installed: true, enabled: plugin.enabled, version: plugin.version, entries: matched }, null, 2));
process.exitCode = matched.length ? 0 : 1;
