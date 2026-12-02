import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { identifier, readText, workspaceDir } from './journal.mjs'

export function readPlan(slug) {
  const folder = workspaceDir('plans')
  if (!folder) throw new Error('No .omo/plans directory in the current workspace.')
  const source = readText(join(folder, identifier(slug) + '.md'))
  return parsePlan(slug, source)
}

function* planLines(source) {
  let fence = null
  let heading = ''
  for (const [index, line] of source.split(/\r?\n/).entries()) {
    const delimiter = line.match(/^ {0,3}(`{3,}|~{3,})/)
    if (delimiter) {
      const marker = delimiter[1]
      if (!fence) fence = marker
      else if (marker[0] === fence[0] && marker.length >= fence.length && !line.trim().slice(marker.length).trim()) fence = null
      continue
    }
    if (fence) continue
    if (/^#{1,2}\s/.test(line)) heading = line
    yield { index, line, heading }
  }
}

const finalWave = /^##\s+final verification wave\s*$/i
const taskSection = heading => /^##\s+todos\s*$/i.test(heading) || finalWave.test(heading)

export function isFinal(plan, task) {
  for (const { index, heading } of planLines(plan.source)) {
    if (index + 1 === task.line) return finalWave.test(heading)
  }
  return false
}

function parsePlan(slug, source) {
  const digest = createHash('sha256').update(source).digest('hex')
  const tasks = []
  const lines = [...planLines(source)]
  const scoped = lines.some(({heading}) => taskSection(heading))
  for (const {index, line, heading} of lines) {
    if (scoped && !taskSection(heading)) continue
    const item = line.match(/^- \[([ xX~])\]\s+(.+?)\s*$/)
    if (!item) continue
    const named = item[2].match(/^([A-Za-z]*\d+)[.)]\s+(.+)$/)
    const id = named ? named[1] : 'T' + (tasks.length + 1)
    const title = named ? named[2] : item[2]
    if (title === '<title>') throw new Error('Fill the scaffold task in ' + slug + ' before execution.')
    if (tasks.some(task => task.id === id)) throw new Error('Duplicate task id in plan: ' + id)
    const status = item[1] === '~' ? 'blocked' : 'pending'
    tasks.push({ id, title, line: index + 1, status })
  }
  if (!tasks.length) throw new Error('Expected top-level Markdown checkboxes in .omo/plans/' + slug + '.md')
  return { digest, tasks, source }
}

export function storedPlan(slug, saved) {
  if (typeof saved?.source !== 'string') throw new Error('Invalid stored plan source')
  const parsed = parsePlan(slug, saved.source)
  if (saved.digest !== parsed.digest || JSON.stringify(saved.tasks) !== JSON.stringify(parsed.tasks)) {
    throw new Error('Stored plan does not match its digest or checklist')
  }
  return parsed
}

export function extendsPlan(previous, current) {
  if (!previous.tasks.every(task => current.tasks.some(row => row.id === task.id && row.title === task.title))) return false
  const preserved = new Set(previous.tasks.map(task => task.id))
  const addedRows = new Set(current.tasks.filter(task => !preserved.has(task.id)).map(task => task.line))
  let inAddedRow = false
  const kept = current.source.split(/\r?\n/).filter((line, index) => {
    if (addedRows.has(index + 1)) { inAddedRow = true; return false }
    if (!line.trim()) return false
    if (inAddedRow && /^\s/.test(line)) return false
    inAddedRow = false
    return true
  })
  return previous.source.split(/\r?\n/).filter(line => line.trim()).join('\n') === kept.join('\n')
}
