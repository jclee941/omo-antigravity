#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, mkdtempSync, mkdirSync, symlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const root = fileURLToPath(new URL('../', import.meta.url));
const lock = JSON.parse(readFileSync(join(root, 'upstream.lock.json'), 'utf8'));
const expected = Object.keys(lock.skills).sort();
const problems = [];
for (const [name, directory] of [
  ...expected.concat(lock.hostSkills).map(name => [name, 'skills']),
  ...lock.agents.map(name => [name, 'agents'])
]) {
  const path = directory === 'agents' ? join(root, directory, name + '.md') : join(root, directory, name, 'SKILL.md');
  if (!existsSync(path)) { problems.push('Missing ' + name + ' in ' + directory); continue; }
  if (!readFileSync(path,'utf8').split('\n').includes('name: ' + name)) problems.push('Frontmatter name differs: ' + path);
}
const shipped = readdirSync(join(root,'skills'),{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name);
for (const name of shipped) if (!expected.includes(name) && !lock.hostSkills.includes(name)) problems.push('Unclassified skill: '+name);

if (process.argv.length > 2) {
  if (process.argv.length !== 4 || process.argv[2] !== '--checkout') throw new Error('Usage: node scripts/check-upstream.mjs [--checkout <official-upstream-clone>]');
  const checkout = process.argv[3];
  const git = (...args) => execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
  // Run the official read-only manifest function from immutable Git objects, even when the
  // supplied checkout is on another branch. The temporary workspace supplies its one local dependency.
  const snapshot = mkdtempSync(join(tmpdir(), 'omo-catalog-'));
  try {
    const archive = execFileSync('git', ['-C', checkout, 'archive', lock.revision,
      'packages/shared-skills', 'packages/omo-senpi/plugin/scripts', 'packages/omo-senpi/skills'],
      {maxBuffer: 64 * 1024 * 1024});
    execFileSync('tar', ['xf', '-', '-C', snapshot], {input: archive});
    mkdirSync(join(snapshot,'node_modules/@oh-my-opencode'),{recursive:true});
    symlinkSync(join(snapshot,'packages/shared-skills'),join(snapshot,'node_modules/@oh-my-opencode/shared-skills'),'junction');
    const registry = await import(pathToFileURL(join(snapshot,'packages/omo-senpi/plugin/scripts/sync-skills.mjs')));
    const official = (await registry.getSkillOutputManifest()).names.sort();
    if (JSON.stringify(official) !== JSON.stringify(expected)) problems.push('Official Senpi skill manifest differs from lock');
  } finally {
    rmSync(snapshot,{recursive:true,force:true});
  }
  for (const [name,entry] of Object.entries(lock.skills)) {
    if (git('rev-parse',lock.revision+':'+entry.source) !== entry.tree) problems.push('Upstream tree mismatch: '+name);
  }
  const native = git('show',lock.revision+':packages/senpi-task/src/agents/builtin/names.ts');
  const agents = [...native.matchAll(/^\s*"([^"]+)",?$/gm)].map(m=>m[1]);
  if (JSON.stringify(agents)!==JSON.stringify(lock.agents)) problems.push('Upstream agent registry differs from lock');
}
const retiredTools = ['grep_search', 'list_dir', 'find_by_name', 'read_url_content'];
for (const file of readdirSync(join(root,'agents')).filter(file => file.endsWith('.md')).sort()) {
  const frontmatter = readFileSync(join(root,'agents',file),'utf8').split('\n---')[0];
  const listed = (frontmatter.split('\ntools:\n')[1] ?? '').split('\n').filter(line => line.startsWith('  - ')).map(line => line.slice(4).trim());
  const retired = retiredTools.filter(tool => listed.includes(tool));
  if (retired.length) problems.push('Retired tool in agents/' + file + ': ' + retired.join(', '));
}
for (const problem of problems) console.error(problem);
if (problems.length) process.exitCode=1;
else console.log(`${lock.edition}@${lock.revision.slice(0,12)}: ${expected.length} upstream skills, ${lock.agents.length} upstream roles, ${lock.hostSkills.length} host skills.`);
