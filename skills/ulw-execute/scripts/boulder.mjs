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

function slugFromText(raw) {
  if (typeof raw !== 'string') return null
  const slug = raw.trim().toLowerCase()
  return /^[a-z0-9][a-z0-9-]{0,79}$/.test(slug) ? slug : null
}

export function planSlugFromBoulder(entry) {
  return slugFromText(entry?.plan_name)
    ?? slugFromText(typeof entry?.active_plan === 'string' ? basename(entry.active_plan, '.md') : '')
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

function readRawBoulder(cwd, { strict = false } = {}) {
  const omoDir = join(cwd, '.omo')
  const dirStat = lstatSync(omoDir, { throwIfNoEntry: false })
  if (!dirStat) return null
  if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
    if (strict) assertRegularOrMissing(omoDir, 'dir')
    return null
  }
  const filePath = join(omoDir, 'boulder.json')
  const fileStat = lstatSync(filePath, { throwIfNoEntry: false })
  if (!fileStat) return null
  if (fileStat.isSymbolicLink() || !fileStat.isFile()) {
    if (strict) assertRegularOrMissing(filePath, 'file')
    return null
  }
  let raw
  try {
    raw = readFileSync(filePath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    if (strict) throw new Error('Refused to overwrite unreadable Boulder state: ' + filePath)
    return null
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    if (strict) throw new Error('Refused to overwrite unreadable Boulder state (invalid JSON): ' + filePath)
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    if (strict) throw new Error('Refused to overwrite invalid Boulder state (expected JSON object): ' + filePath)
    return null
  }
  if (strict && parsed.works !== undefined) {
    if (!parsed.works || typeof parsed.works !== 'object' || Array.isArray(parsed.works)) {
      throw new Error('Refused to overwrite invalid Boulder state (expected works object): ' + filePath)
    }
    for (const [key, value] of Object.entries(parsed.works)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Refused to overwrite invalid Boulder work entry for ' + key + ': ' + filePath)
      }
    }
  }
  return parsed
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

function findWorkKey(works, workId) {
  if (Object.hasOwn(works, workId)) return workId
  for (const [key, entry] of Object.entries(works)) {
    if (entry && typeof entry === 'object' && !Array.isArray(entry) && typeof entry.work_id === 'string' && entry.work_id.trim() === workId) {
      return key
    }
  }
  return null
}

function hasLegacyWork(existing) {
  return Boolean(
    planSlugFromBoulder(existing)
    || (typeof existing.active_work_id === 'string' && existing.active_work_id.trim())
    || (typeof existing.active_plan === 'string' && existing.active_plan.trim())
    || (typeof existing.plan_name === 'string' && existing.plan_name.trim()),
  )
}

function assertCompatibleEntry(workId, entry, planSlug, { allowCompleted = true } = {}) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return
  const nameSlug = slugFromText(entry.plan_name)
  const activePlanSlug = slugFromText(typeof entry.active_plan === 'string' ? basename(entry.active_plan, '.md') : '')
  if (nameSlug && nameSlug !== planSlug) {
    throw new Error('Boulder work ' + workId + ' already belongs to plan ' + nameSlug)
  }
  if (activePlanSlug && activePlanSlug !== planSlug) {
    throw new Error('Boulder work ' + workId + ' already belongs to plan ' + activePlanSlug)
  }
  if (!nameSlug && !activePlanSlug) {
    const rawPlan = (typeof entry.active_plan === 'string' && entry.active_plan.trim())
      || (typeof entry.plan_name === 'string' && entry.plan_name.trim())
    if (rawPlan) {
      throw new Error('Boulder work ' + workId + ' already exists for an incompatible plan: ' + rawPlan)
    }
  }
  if (!allowCompleted && entry.status === 'completed') {
    throw new Error('Boulder work ' + workId + ' is already completed; choose a fresh run id.')
  }
}

export function assertBoulderWorkCompatible(cwd, workId, planSlug, { allowCompleted = true } = {}) {
  const omoDir = join(cwd, '.omo')
  if (!assertRegularOrMissing(omoDir, 'dir')) return
  const filePath = join(omoDir, 'boulder.json')
  if (!assertRegularOrMissing(filePath, 'file')) return
  const existing = readRawBoulder(cwd, { strict: true })
  if (!existing) return
  let prior = null
  if (existing.works && typeof existing.works === 'object' && !Array.isArray(existing.works)) {
    const key = findWorkKey(existing.works, workId)
    prior = key ? existing.works[key] : null
  } else if (hasLegacyWork(existing)) {
    const legacySlug = planSlugFromBoulder(existing)
    const legacyId = typeof existing.active_work_id === 'string' && existing.active_work_id.trim()
      ? existing.active_work_id.trim()
      : (legacySlug ?? 'legacy')
    if (legacyId === workId) prior = existing
  }
  assertCompatibleEntry(workId, prior, planSlug, { allowCompleted })
}

export function syncBoulderWork(cwd, { workId, planSlug, status, worktreePath = null, sessionId = null, allowCompleted = status === 'completed' }) {
  const omoDir = join(cwd, '.omo')
  if (!assertRegularOrMissing(omoDir, 'dir')) mkdirSync(omoDir)
  const filePath = join(omoDir, 'boulder.json')

  return withBoulderLock(omoDir, () => {
    assertRegularOrMissing(omoDir, 'dir')
    assertRegularOrMissing(filePath, 'file')

    const existing = readRawBoulder(cwd, { strict: true }) ?? {}
    const now = new Date().toISOString()
    const works = {}

    if (existing.works && typeof existing.works === 'object' && !Array.isArray(existing.works)) {
      for (const [key, value] of Object.entries(existing.works)) {
        if (value && typeof value === 'object' && !Array.isArray(value)) works[key] = { ...value }
      }
    } else if (hasLegacyWork(existing)) {
      const legacySlug = planSlugFromBoulder(existing)
      const legacyId = typeof existing.active_work_id === 'string' && existing.active_work_id.trim()
        ? existing.active_work_id.trim()
        : (legacySlug ?? 'legacy')
      works[legacyId] = {
        work_id: legacyId,
        ...(typeof existing.active_plan === 'string' && existing.active_plan.trim()
          ? { active_plan: existing.active_plan }
          : (legacySlug ? { active_plan: '.omo/plans/' + legacySlug + '.md' } : {})),
        ...(typeof existing.plan_name === 'string' && existing.plan_name.trim()
          ? { plan_name: existing.plan_name }
          : (legacySlug ? { plan_name: legacySlug } : {})),
        status: existing.status ?? 'active',
        started_at: existing.started_at ?? now,
        ...(typeof existing.ended_at === 'string' ? { ended_at: existing.ended_at } : {}),
        updated_at: existing.updated_at ?? now,
        session_ids: Array.isArray(existing.session_ids) ? [...existing.session_ids] : [],
        session_origins: existing.session_origins && typeof existing.session_origins === 'object' ? { ...existing.session_origins } : {},
        ...(existing.worktree_path ? { worktree_path: existing.worktree_path } : {}),
        task_sessions: existing.task_sessions && typeof existing.task_sessions === 'object' ? { ...existing.task_sessions } : {},
      }
    }

    const existingKey = findWorkKey(works, workId)
    const existingWork = existingKey ? works[existingKey] : null
    assertCompatibleEntry(workId, existingWork, planSlug, { allowCompleted })
    const prior = existingWork ?? {}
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
      updated.ended_at = prior.status === 'completed' && typeof prior.ended_at === 'string' ? prior.ended_at : now
      delete updated.stale_since
    } else if (status === 'active') {
      delete updated.ended_at
      delete updated.stale_since
    }
    const targetKey = existingKey ?? workId
    works[targetKey] = updated

    const preferredId = status === 'active'
      ? targetKey
      : (typeof existing.active_work_id === 'string' ? (findWorkKey(works, existing.active_work_id) ?? targetKey) : targetKey)
    const mirrorId = selectMirrorKey(works, preferredId)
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
