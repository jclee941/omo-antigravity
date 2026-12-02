#!/usr/bin/env node
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { hostname } from 'node:os'
import { fileURLToPath } from 'node:url'
import { identifier, open, workspaceDir } from './journal.mjs'
import { lanes, options } from './delivery.mjs'

const usage = 'lane.mjs <run> prepare <lane> <local-base-ref> | observe <lane> <pr-number> | close|cancel <lane>'
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const root = process.cwd()
const commit = (cwd, ref) => git(cwd, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}')
const branch = cwd => git(cwd, 'symbolic-ref', '--short', 'HEAD')
const clean = cwd => !git(cwd, 'status', '--porcelain', '--ignored', '--untracked-files=all')

function checkCheckout(lane) {
  if (realpathSync(lane.path) !== lane.path || git(lane.path, 'rev-parse', '--show-toplevel') !== lane.path ||
      git(lane.path, 'rev-parse', '--path-format=absolute', '--git-common-dir') !== git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir') ||
      branch(lane.path) !== lane.branch) throw new Error('Checkout ownership changed; leaving path and branch in place.')
}

function register(id, run, base, borrowed) {
  const baseSha = commit(root, base)
  if (borrowed) {
    const path = realpathSync(borrowed)
    if (path === git(root, 'rev-parse', '--show-toplevel')) throw new Error('The coordinating checkout cannot be borrowed.')
    const lane = { id, base, baseSha, path, branch: branch(path), owned: false }
    checkCheckout(lane)
    git(path, 'merge-base', '--is-ancestor', baseSha, 'HEAD')
    if (!clean(path)) throw new Error('The supplied worktree has local changes.')
    return lane
  }
  const key = randomUUID()
  const folder = workspaceDir('worktrees', true)
  return { id, base, baseSha, path: join(folder, key), branch: 'omo/' + run + '/' + id + '-' + key, owned: true }
}

function ensureReady(lane) {
  if (!existsSync(lane.path)) {
    if (!lane.owned) throw new Error('The borrowed checkout is missing.')
    git(root, 'worktree', 'add', '-b', lane.branch, lane.path, lane.baseSha)
  }
  checkCheckout(lane)
}

export function verifyPull(pr, policy, lane, head) {
  if (pr.repo?.toLowerCase() !== policy.repo.toLowerCase() || pr.headRepo?.toLowerCase() !== (policy.headRepo ?? policy.repo).toLowerCase() || pr.base !== policy.base || pr.head !== lane.branch || pr.headSha !== head) {
    throw new Error('Pull request target, branch or head differs from the authorized lane.')
  }
  if (pr.checks && pr.checks !== 'SUCCESS') throw new Error('Pull request checks are ' + pr.checks + '; delivery remains unverified.')
  if (pr.reviewDecision && pr.reviewDecision !== 'APPROVED') throw new Error('Pull request review is ' + pr.reviewDecision + '; delivery remains unverified.')
  if (policy.delivery === 'ship' && (!pr.merged || !pr.mergeCommit)) throw new Error('Ship requires an observed merge commit.')
  if (policy.delivery === 'make-pr' && !['OPEN', 'MERGED'].includes(pr.state)) throw new Error('Pull request is closed without merging.')
  return { url: pr.url, head, mergeCommit: pr.mergeCommit, state: pr.state, checks: pr.checks, reviewDecision: pr.reviewDecision }
}

function observe(policy, lane, number) {
  if (policy.delivery === 'direct' || !policy.authorization) throw new Error('No external publication scope in this run.')
  if (!/^[1-9]\d*$/.test(number ?? '')) throw new Error('Supply a pull request number.')
  checkCheckout(lane)
  if (!clean(lane.path)) throw new Error('Commit and verify the final lane tree before observing delivery.')
  const cli = fileURLToPath(new URL('../../github/scripts/cli.ts', import.meta.url))
  const output = execFileSync('bun', [cli, 'pr', 'view', '--repo', policy.repo, '--number', number, '--body', 'false'], {
    encoding: 'utf8', timeout: 60000, maxBuffer: 4 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  })
  return verifyPull(JSON.parse(output), policy, lane, commit(lane.path, 'HEAD'))
}

function prepareClose(lane, policy, cancel) {
  if (lane.status === 'reserved' && cancel && !existsSync(lane.path)) {
    return { head: lane.baseSha, cancel }
  }
  checkCheckout(lane)
  if (!clean(lane.path)) throw new Error('Worktree has uncommitted, untracked or ignored files; preserving it.')
  const head = commit(lane.path, 'HEAD')
  if (cancel && head !== lane.baseSha) throw new Error('Worktree has committed work; preserve or deliver it.')
  if (!cancel && policy.delivery !== 'direct' && lane.receipt?.head !== head) throw new Error('Observe the pull request for the current head before closing.')
  if (!cancel && policy.delivery === 'direct') git(root, 'merge-base', '--is-ancestor', head, 'HEAD')
  return { head, cancel }
}

function release(lane, policy) {
  if (!lane.owned) {
    const current = prepareClose(lane, policy, lane.closing.cancel)
    if (current.head !== lane.closing.head) throw new Error('Borrowed checkout moved during cleanup; preserving it.')
    return
  }
  const name = 'refs/heads/' + lane.branch
  const ref = git(root, 'for-each-ref', '--format=%(objectname)', name)
  if (ref && ref !== lane.closing.head) throw new Error('Owned branch moved after the cleanup was recorded; preserving it.')
  if (existsSync(lane.path)) {
    checkCheckout(lane)
    if (!clean(lane.path)) throw new Error('Worktree changed since cleanup was requested; preserving it.')
    git(root, 'worktree', 'remove', lane.path)
  }
  if (ref && (lane.closing.cancel || policy.delivery !== 'make-pr')) {
    if (git(root, 'worktree', 'list', '--porcelain', '-z').split('\0').includes('branch ' + name)) {
      throw new Error('Owned branch is attached to a different checkout; preserving it.')
    }
    git(root, 'update-ref', '-d', name, lane.closing.head)
  }
}

function main([run, action, name, value, ...extra]) {
  if (run === '--help') return usage
  if (extra.length || !['prepare','observe','close','cancel'].includes(action)) throw new Error(usage)
  const id = identifier(name)
  const journal = open('runs', identifier(run))
  const policy = journal.header.policy ?? options()
  if (policy.profile === 'light' && id !== 'plan') throw new Error('Light profile uses one lane named plan.')
  const read = history => {
    const result = lanes(history).find(lane => lane.id === id)
    if (result?.owned) {
      const key = basename(result.path)
      const folder = workspaceDir('worktrees')
      if (!folder || !/^[0-9a-f-]{36}$/.test(key) || result.path !== join(folder, key) ||
          result.branch !== 'omo/' + run + '/' + id + '-' + key) throw new Error('Invalid owned worktree path or branch in journal.')
    }
    return result
  }
  function update(build) {
    const history = journal.update((header, events) => {
      if (events.some(event => event.type === 'finish')) throw new Error('The run is complete.')
      return build(read(events), events)
    })
    return read(history)
  }
  if (action === 'prepare') {
    if (!value) throw new Error(usage)
    const lane = update((current, history) => {
      if (current) {
        if (current.base !== value || !['reserved', 'ready'].includes(current.status)) throw new Error('Lane is closed or uses a different base.')
        return null
      }
      const borrowed = lanes(history).length === 0 ? policy.existingWorktree : null
      return { type: 'lane-register', lane: register(id, run, value, borrowed) }
    })
    ensureReady(lane)
    return update(current => {
      if (current.status === 'ready') return null
      if (current.status !== 'reserved') throw new Error('Lane closed during preparation.')
      return { type: 'lane-ready', id }
    })
  }
  const lane = read(journal.read())
  if (!lane) throw new Error('Unknown lane: ' + id)
  if (action === 'observe') {
    if (lane.status !== 'ready') throw new Error('Only a ready lane can be observed.')
    const receipt = observe(policy, lane, value)
    return update(current => {
      if (current.status !== 'ready') throw new Error('Lane closed during observation.')
      return { type: 'lane-delivery', id, receipt }
    })
  }
  if (value) throw new Error(usage)
  const cancel = action === 'cancel'
  if (lane.status === (cancel ? 'cancelled' : 'closed')) return lane
  const closing = update(current => {
    if (current.status === 'closing' && current.closing.cancel === cancel) return null
    if (!['reserved','ready'].includes(current.status)) throw new Error('Different cleanup is already recorded.')
    return { type: 'lane-closing', id, ...prepareClose(current, policy, cancel) }
  })
  release(closing, policy)
  return update(current => current.status === 'closing' ? { type: 'lane-closed', id } : null)
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2)
    if (args[0] === '--help') console.log(usage)
    else {
      const [run, , lane] = args
      const name = identifier(run) + '.' + identifier(lane) + '.lock'
      const lock = join(workspaceDir('worktree-locks', true), name)
      try { writeFileSync(lock, JSON.stringify({ pid: process.pid, host: hostname() }), { flag: 'wx', mode: 0o600 }) }
      catch (error) {
        if (error.code === 'EEXIST') throw new Error('Another lane operation holds ' + lock + '. Inspect its owner before recovery.')
        throw error
      }
      try { console.log(JSON.stringify(main(args))) } finally { unlinkSync(lock) }
    }
  } catch (error) { console.error('lane: ' + error.message); process.exitCode = 1 }
}
