import { randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const ACTIVE_STATUSES = new Set(['active', 'paused'])
const LOCK_TIMEOUT_MS = 5000
const STALE_LOCK_MS = 10000
const SLEEP_BUFFER = new Int32Array(new SharedArrayBuffer(4))

function sleepSync(ms) {
  Atomics.wait(SLEEP_BUFFER, 0, 0, ms)
}

function isPidAlive(pid) {
  if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return Boolean(error && error.code === 'EPERM')
  }
}

function tryClearStaleLock(lockPath) {
  const stat = lstatSync(lockPath, { throwIfNoEntry: false })
  if (!stat) return
  if (stat.isSymbolicLink()) throw new Error('Refused symlinked Boulder lock: ' + lockPath)
  let stale = Date.now() - stat.mtimeMs > STALE_LOCK_MS
  if (!stale) {
    try {
      const holder = JSON.parse(readFileSync(lockPath, 'utf8'))
      if (typeof holder?.pid === 'number' && !isPidAlive(holder.pid)) stale = true
    } catch {
      // Lock writer may still be flushing; only clear after age threshold.
    }
  }
  if (!stale) return
  const recheck = lstatSync(lockPath, { throwIfNoEntry: false })
  if (recheck && !recheck.isSymbolicLink() && recheck.ino === stat.ino && recheck.mtimeMs === stat.mtimeMs) {
    try { unlinkSync(lockPath) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}

function withBoulderLock(omoDir, fn) {
  const lockPath = join(omoDir, '.boulder.lock')
  const token = JSON.stringify({ pid: process.pid, nonce: randomUUID(), createdAt: Date.now() }) + '\n'
  const deadline = Date.now() + LOCK_TIMEOUT_MS
  while (true) {
    try {
      writeFileSync(lockPath, token, { flag: 'wx', mode: 0o600 })
      break
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      tryClearStaleLock(lockPath)
      if (Date.now() >= deadline) throw new Error('Timed out waiting for Boulder lock: ' + lockPath)
      sleepSync(15)
    }
  }
  try {
    return fn()
  } finally {
    try { unlinkSync(lockPath) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}

function assertRegularOrMissing(path, expectedType) {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return null
  if (stat.isSymbolicLink()) throw new Error('Refused symlinked Boulder path: ' + path)
  if (expectedType === 'dir' && !stat.isDirectory()) throw new Error('Expected regular directory: ' + path)
  if (expectedType === 'file' && !stat.isFile()) throw new Error('Expected regular file: ' + path)
  return stat
}

export function planSlugFromBoulder(entry) {
  const candidates = [entry?.plan_name, typeof entry?.active_plan === 'string' ? basename(entry.active_plan, '.md') : '']
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue
    const slug = raw.trim().toLowerCase()
    if (/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return slug
  }
  return null
}

export function sanitizeRunIdFromWorkId(workId) {
  const slug = String(workId ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) throw new Error('Cannot derive a valid run id from Boulder work id: ' + workId)
  return slug
}

function readRawBoulder(cwd) {
  const omoDir = join(cwd, '.omo')
  const dirStat = lstatSync(omoDir, { throwIfNoEntry: false })
  if (!dirStat || dirStat.isSymbolicLink() || !dirStat.isDirectory()) return null
  const filePath = join(omoDir, 'boulder.json')
  const fileStat = lstatSync(filePath, { throwIfNoEntry: false })
  if (!fileStat || fileStat.isSymbolicLink() || !fileStat.isFile()) return null
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

function normalizeWork(workId, entry, activeWorkId) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
  const status = typeof entry.status === 'string' ? entry.status : 'active'
  if (!ACTIVE_STATUSES.has(status)) return null
  const planSlug = planSlugFromBoulder(entry)
  if (!planSlug) return null
  const activePlan = typeof entry.active_plan === 'string' && entry.active_plan.trim()
    ? entry.active_plan.trim()
    : '.omo/plans/' + planSlug + '.md'
  return {
    workId,
    planSlug,
    activePlan,
    status,
    worktreePath: typeof entry.worktree_path === 'string' && entry.worktree_path.trim() ? entry.worktree_path.trim() : null,
    startedAt: typeof entry.started_at === 'string' ? entry.started_at : null,
    updatedAt: typeof entry.updated_at === 'string' ? entry.updated_at : null,
    sessionCount: Array.isArray(entry.session_ids) ? entry.session_ids.length : 0,
    isActiveMirror: workId === activeWorkId,
  }
}

export function readActiveBoulderWorks(cwd) {
  const state = readRawBoulder(cwd)
  if (!state) return []
  const works = []
  if (state.works && typeof state.works === 'object' && !Array.isArray(state.works)) {
    const activeWorkId = typeof state.active_work_id === 'string' ? state.active_work_id : null
    for (const [key, entry] of Object.entries(state.works)) {
      const workId = typeof entry?.work_id === 'string' && entry.work_id.trim() ? entry.work_id.trim() : key
      const normalized = normalizeWork(workId, entry, activeWorkId)
      if (normalized) works.push(normalized)
    }
    return works.sort((a, b) => Number(b.isActiveMirror) - Number(a.isActiveMirror) || a.workId.localeCompare(b.workId))
  }
  const legacySlug = planSlugFromBoulder(state)
  if (!legacySlug) return []
  const legacyId = typeof state.active_work_id === 'string' && state.active_work_id.trim() ? state.active_work_id.trim() : legacySlug
  const normalized = normalizeWork(legacyId, state, legacyId)
  return normalized ? [normalized] : []
}

function selectMirrorKey(works, preferredId) {
  const entries = Object.entries(works)
  const active = entries.filter(([, w]) => !w.status || w.status === 'active')
  if (active.length) {
    if (preferredId && works[preferredId] && (!works[preferredId].status || works[preferredId].status === 'active')) return preferredId
    return active[0][0]
  }
  const paused = entries.filter(([, w]) => w.status === 'paused')
  if (paused.length) return paused[0][0]
  return preferredId && works[preferredId] ? preferredId : entries[0]?.[0] ?? null
}

export function syncBoulderWork(cwd, { workId, planSlug, status, worktreePath = null, sessionId = null }) {
  const omoDir = join(cwd, '.omo')
  if (!assertRegularOrMissing(omoDir, 'dir')) mkdirSync(omoDir)
  const filePath = join(omoDir, 'boulder.json')

  return withBoulderLock(omoDir, () => {
    assertRegularOrMissing(omoDir, 'dir')
    assertRegularOrMissing(filePath, 'file')

    const existing = readRawBoulder(cwd) ?? {}
    const now = new Date().toISOString()
    const works = {}

    if (existing.works && typeof existing.works === 'object' && !Array.isArray(existing.works)) {
      for (const [key, value] of Object.entries(existing.works)) {
        if (value && typeof value === 'object' && !Array.isArray(value)) works[key] = { ...value }
      }
    } else if (planSlugFromBoulder(existing)) {
      const legacySlug = planSlugFromBoulder(existing)
      const legacyId = typeof existing.active_work_id === 'string' && existing.active_work_id.trim() ? existing.active_work_id.trim() : legacySlug
      works[legacyId] = {
        work_id: legacyId,
        active_plan: existing.active_plan ?? '.omo/plans/' + legacySlug + '.md',
        plan_name: existing.plan_name ?? legacySlug,
        status: existing.status ?? 'active',
        started_at: existing.started_at ?? now,
        updated_at: existing.updated_at ?? now,
        session_ids: Array.isArray(existing.session_ids) ? [...existing.session_ids] : [],
        session_origins: existing.session_origins && typeof existing.session_origins === 'object' ? { ...existing.session_origins } : {},
        ...(existing.worktree_path ? { worktree_path: existing.worktree_path } : {}),
        task_sessions: existing.task_sessions && typeof existing.task_sessions === 'object' ? { ...existing.task_sessions } : {},
      }
    }

    const prior = works[workId] ?? {}
    const priorSessions = Array.isArray(prior.session_ids) ? [...prior.session_ids] : []
    const priorOrigins = prior.session_origins && typeof prior.session_origins === 'object' ? { ...prior.session_origins } : {}
    const taggedSession = sessionId ? (sessionId.includes(':') ? sessionId : 'agy:' + sessionId) : null
    if (taggedSession && !priorSessions.includes(taggedSession)) {
      priorSessions.push(taggedSession)
      priorOrigins[taggedSession] = priorSessions.length === 1 ? 'direct' : 'appended'
    }

    const activePlan = typeof prior.active_plan === 'string' && prior.active_plan.trim()
      ? prior.active_plan
      : '.omo/plans/' + planSlug + '.md'
    const updated = {
      ...prior,
      work_id: workId,
      active_plan: activePlan,
      plan_name: planSlug,
      status,
      started_at: typeof prior.started_at === 'string' ? prior.started_at : now,
      updated_at: now,
      session_ids: priorSessions,
      session_origins: priorOrigins,
      task_sessions: prior.task_sessions && typeof prior.task_sessions === 'object' ? { ...prior.task_sessions } : {},
    }
    if (worktreePath) updated.worktree_path = worktreePath
    if (status === 'completed') {
      updated.ended_at = now
      delete updated.stale_since
    } else if (status === 'active') {
      delete updated.ended_at
      delete updated.stale_since
    }
    works[workId] = updated

    const mirrorId = selectMirrorKey(works, status === 'active' ? workId : (typeof existing.active_work_id === 'string' ? existing.active_work_id : workId))
    const mirror = works[mirrorId] ?? updated
    const nextState = {
      schema_version: 2,
      active_work_id: mirror.work_id,
      works,
      active_plan: mirror.active_plan,
      plan_name: mirror.plan_name,
      status: mirror.status,
      started_at: mirror.started_at,
      ...(mirror.ended_at ? { ended_at: mirror.ended_at } : {}),
      updated_at: mirror.updated_at,
      session_ids: [...mirror.session_ids],
      session_origins: { ...mirror.session_origins },
      ...(mirror.worktree_path ? { worktree_path: mirror.worktree_path } : {}),
      task_sessions: { ...mirror.task_sessions },
    }

    const temp = join(omoDir, '.boulder-' + randomUUID() + '.tmp')
    writeFileSync(temp, JSON.stringify(nextState, null, 2) + '\n', { mode: 0o600 })
    renameSync(temp, filePath)
    return nextState
  })
}
