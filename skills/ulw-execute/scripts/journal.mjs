import { randomUUID } from 'node:crypto'
import { linkSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export function identifier(value) {
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(value ?? '')) throw new Error('Use a lowercase identifier of 1–80 letters, digits or hyphens.')
  return value
}

function directory(path, create) {
  if (create) {
    try { mkdirSync(path) } catch (error) { if (error.code !== 'EEXIST') throw error }
  }
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (stat && !stat.isDirectory()) throw new Error('Expected a regular workspace directory: ' + path)
  return Boolean(stat)
}

export function workspaceDir(kind, create = false) {
  const omo = join(process.cwd(), '.omo')
  if (!directory(omo, create)) return null
  const folder = join(omo, kind)
  return directory(folder, create) ? folder : null
}

export function readText(path) {
  if (!lstatSync(path).isFile()) throw new Error('Expected a regular file: ' + path)
  return readFileSync(path, 'utf8')
}

function publish(path, record) {
  // A hard link publishes a fully written event only when its sequence is unused.
  const temp = join(dirname(path), '.pending-' + randomUUID())
  writeFileSync(temp, JSON.stringify(record) + '\n', { flag: 'wx', mode: 0o600 })
  try {
    linkSync(temp, path)
    return true
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    return false
  } finally {
    unlinkSync(temp)
  }
}

export function list(kind) {
  const folder = workspaceDir(kind)
  if (!folder) return []
  if (kind === 'teams') return readdirSync(folder, { withFileTypes: true }).filter(entry =>
    entry.isDirectory() && /^[a-z0-9][a-z0-9-]{0,79}$/.test(entry.name) && lstatSync(join(folder, entry.name, 'team.json'), { throwIfNoEntry: false })?.isFile()
  ).map(entry => entry.name).sort()
  return readdirSync(folder).filter(name => /^[a-z0-9][a-z0-9-]{0,79}\.json$/.test(name)).sort().map(name => name.slice(0, -5))
}

export function open(kind, id, initial) {
  const folder = workspaceDir(kind, Boolean(initial))
  if (!folder) throw new Error('No saved ' + kind + ' in this workspace')
  identifier(id)
  const teamDir = kind === 'teams' ? join(folder, id) : null
  if (teamDir && !directory(teamDir, Boolean(initial))) throw new Error('Unknown team: ' + id)
  const path = teamDir ? join(teamDir, 'team.json') : join(folder, id + '.json')
  const events = teamDir ? join(teamDir, 'events') : join(folder, id + '.events')
  const created = initial ? publish(path, initial) : false
  const header = JSON.parse(readText(path))
  if (header.schema !== 1 || header.id !== id) throw new Error('Unrecognized journal header: ' + path)
  return {
    header,
    created,
    read() {
      if (!directory(events, false)) return []
      return readdirSync(events).filter(name => /^\d{10}\.json$/.test(name)).sort()
        .map((name, index) => {
          if (Number(name.slice(0, -5)) !== index + 1) throw new Error('Incomplete journal: ' + events)
          return JSON.parse(readText(join(events, name)))
        })
    },
    update(build) {
      directory(events, true)
      for (let attempt = 0; attempt < 32; attempt++) {
        const history = this.read()
        const event = build(header, history)
        if (!event) return history
        const record = { ...event, at: new Date().toISOString() }
        const name = String(history.length + 1).padStart(10, '0') + '.json'
        if (publish(join(events, name), record)) return [...history, record]
      }
      throw new Error('Other writers are active. Retry this command.')
    },
  }
}

export function removeUnstartedRun(id) {
  const folder = workspaceDir('runs')
  if (!folder) return
  identifier(id)
  if (lstatSync(join(folder, id + '.events'), { throwIfNoEntry: false })) return
  try { unlinkSync(join(folder, id + '.json')) } catch (error) { if (error.code !== 'ENOENT') throw error }
}

export function removeArchivedTeam(id) {
  const folder = workspaceDir('teams')
  const target = join(folder, identifier(id))
  const retired = join(folder, '.deleting-' + randomUUID())
  renameSync(target, retired)
  rmSync(retired, { recursive: true })
}

export function required(value, label) {
  if (!value?.trim()) throw new Error('Missing ' + label)
  return value.trim()
}
