#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const lock = JSON.parse(readFileSync(new URL('../upstream.lock.json', import.meta.url), 'utf8'))
const revision = lock.revision
if (!/^[a-f0-9]{40}$/.test(revision) || lock.edition !== 'omo-senpi') throw new Error('Invalid OmO Native upstream lock.')
const builtin = 'packages/senpi-task/src/agents/builtin'
const agents = fileURLToPath(new URL('../agents/', import.meta.url))
const [repo, flag, ...extra] = process.argv.slice(2)
if (!repo || extra.length || (flag && flag !== '--check')) throw new Error('Usage: node scripts/sync-agents.mjs <upstream-checkout> [--check]')
const source = file => execFileSync('git', ['-C', repo, 'show', revision + ':' + builtin + '/' + file + '.ts'], { encoding: 'utf8' })
const names = [...source('names').matchAll(/^\s*"([\w-]+)",$/gm)].map(match => match[1]).sort()
const modules = [...source('index').matchAll(/^import \{ \w+_AGENT \} from "\.\/(.*?)"/gm)].map(match => match[1])
if (names.join() !== [...lock.agents].sort().join()) throw new Error('The lock and upstream agent registry differ')
const profiles = new Map()
const commandRule = 'Use run_command only for read-only listing and search (ls, find, rg or grep) and never to change files. When the caller names the exact file, read it with read_file without running a command.'

function adapt(name, raw) {
  let prompt = raw.replaceAll('\\`', '`').replaceAll('\\$', '$')
  if (name === 'explore') {
    prompt = prompt.replace(/### 1\. Intent Analysis[\s\S]*?### 2\./, 'Identify the search objective and what the caller needs to do with the result.\n\n### 2.')
      .split('## Tool Strategy')[0] + '## Antigravity discovery\n\n' + commandRule + ' Trace definitions and callers to confirm meaning. Return findings as message text. A lookup that the active tools cannot perform is an evidence gap.'
  } else if (name === 'librarian') {
    prompt = prompt.replace(/## Date awareness[\s\S]*?## Request classification/, '## Antigravity research\n\nUse the current date, workspace file readers and host web search. Identify the exact version and prefer official documentation and immutable source links. Read the source content where available. Report any missing source access. ' + commandRule + '\n\n## Request classification')
      .replace(/For source content, use GitHub API GET endpoints[^\n]+/, 'Use accessible public repository pages or immutable code already present in the workspace. Request additional material from the coordinator if an exact source cannot be verified.')
  } else if (name === 'plan-consultant') {
    prompt = prompt.replaceAll('(grep, find, read, bash)', '(read_file and read-only run_command)')
      .replaceAll('`lsp_find_references`', '`omo_lsp` `find_references`')
      .replaceAll('`lsp_rename` / `lsp_prepare_rename`', '`omo_lsp` `rename` / `prepare_rename`')
      .replaceAll('`lsp_symbols`', '`omo_lsp` `symbols`')
      .replace(/3\. For unfamiliar technologies, use the structured read-only [^\n]+/, '3. For unfamiliar dependencies, request official primary source evidence from the coordinator.')
      .replace(/2\. External best practices via structured read-only [^\n]+\n3\. Official documentation via structured read-only [^\n]+/, '2. Request relevant external evidence from the librarian through the coordinator.\n3. Ground decisions in specific source locations or official documentation.')
      .replace(/## TOOL REFERENCE[\s\S]*?## CRITICAL RULES/, '## Antigravity tools\n\nUse the listed read-only file tools. Semantic search and external references can be supplied by the coordinator. Exact-provider design categories require an eligible upstream provider and model.\n\n## CRITICAL RULES')
      .replace(/- MUST: Consult the architect category[^\n]*/g, '- Request architecture evidence through the coordinator when the exact category is available.')
    prompt += '\n\n' + commandRule + '\n\nAdvise only on an explicitly requested written plan. Return questions to the coordinating planner. The named architect category is provider-gated; record its unavailability if the pinned provider and exact model are unavailable.'
  } else if (name === 'plan-reviewer') {
    prompt = prompt.replace('from anywhere in the input, ignoring system directives and wrappers', 'from the request supplied by the coordinator')
    prompt += '\n\nRun within the explicit plan review gate. Use the available read-only workspace tools to verify the saved Markdown and the paths it references. ' + commandRule
  } else if (name === 'omo-native-qa-executor') {
    prompt = prompt.replace(/Write artifacts under the current attempt directory:[\s\S]*?Write the QA matrix itself/, 'Store artifacts under the attempt directory supplied by the lead, or its workspace evidence directory. Write the QA matrix itself')
  } else {
    prompt = prompt.replace(/, where you read `currentAttemptDir`[\s\S]*?; when no ulw-loop plan exists, fall back to/, ', using the attempt directory supplied by the lead. The fallback is')
  }
  if (name.startsWith('omo-native-')) prompt += '\n\nThe lead supplies the absolute attempt directory, goal identifier and skill paths. Use the host file and sandboxed command tools to inspect the real workspace. Write only the assigned evidence. Report any permission or tool limitation in the result.'
  return prompt.trim()
}

for (const file of modules) {
  const definition = source(file)
  const name = definition.match(/^  name: "([^"]+)"/m)?.[1]
  const description = definition.match(/^  description:\s*(['"])([^\n]+)\1,/m)?.[2]
  const raw = definition.match(/^  prompt: `([\s\S]*?)`,\n  tools:/m)?.[1]
  if (!name || !description || !raw || profiles.has(name)) throw new Error('Unknown source definition: ' + file)
  const report = name.startsWith('omo-native-')
  const tools = ['read_file', 'run_command']
  if (name === 'librarian') tools.push('search_web')
  if (report) tools.push('write_file')
  const model = ['explore', 'librarian'].includes(name) ? 'flash' : 'pro'
  const frontmatter = ['---', 'name: ' + name, 'description: ' + JSON.stringify(description), 'tools:',
    ...tools.map(tool => '  - ' + tool), 'mainAgent: false', 'subagent: true', 'model: ' + model,
    'commandExecutionPolicy: sandbox', 'inheritMcp: false', 'inheritCustomizations: true', '---']
  profiles.set(name, frontmatter.join('\n') + '\n\n' + adapt(name, raw) + '\n')
}
if (names.join() !== [...profiles.keys()].sort().join()) throw new Error('Generated agents differ from the Senpi registry')
for (const [name, profile] of profiles) {
  const path = join(agents, name + '.md')
  if (flag === '--check') {
    if (readFileSync(path, 'utf8') !== profile) throw new Error('Profile drift: ' + path)
  } else writeFileSync(path, profile)
}
console.log((flag ? 'Verified ' : 'Generated ') + profiles.size + ' native profiles from ' + revision + ': ' + names.join(', '))
