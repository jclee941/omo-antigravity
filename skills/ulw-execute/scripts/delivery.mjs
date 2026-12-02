import { realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readText, required } from './journal.mjs'

export function options(args = []) {
  const { values: v } = parseArgs({ args, options: {
    light: { type: 'boolean' }, 'make-pr': { type: 'boolean' }, ship: { type: 'boolean' },
    authorization: { type: 'string' }, repo: { type: 'string' }, 'head-repo': { type: 'string' }, base: { type: 'string' }, worktree: { type: 'string' },
  } })
  const delivery = v.ship ? 'ship' : v['make-pr'] ? 'make-pr' : 'direct'
  if (delivery !== 'direct') {
    required(v.authorization, 'explicit user publication request (--authorization)')
    if (!/^[\w.-]+\/[\w.-]+$/.test(v.repo ?? '')) throw new Error('External delivery requires --repo OWNER/REPOSITORY')
    if (v['head-repo'] && !/^[\w.-]+\/[\w.-]+$/.test(v['head-repo'])) throw new Error('Invalid --head-repo')
    required(v.base, 'target branch (--base)')
  } else if (v.authorization || v.repo || v.base || v['head-repo']) throw new Error('Select --make-pr or --ship for external delivery')
  if (v.worktree && !isAbsolute(v.worktree)) throw new Error('--worktree requires an absolute path')
  return { profile: v.light ? 'light' : 'full', delivery, authorization: v.authorization ?? null,
    repo: v.repo ?? null, headRepo: v['head-repo'] ?? v.repo ?? null, base: v.base ?? null, existingWorktree: v.worktree ?? null }
}

export function lanes(events) {
  const records = new Map()
  for (const event of events) {
    if (!event.type.startsWith('lane-')) continue
    if (event.type === 'lane-register') {
      if (records.has(event.lane.id)) throw new Error('Duplicate delivery lane in journal')
      records.set(event.lane.id, { ...event.lane, status: 'reserved' })
      continue
    }
    const lane = records.get(event.id)
    if (!lane) throw new Error('Unknown delivery lane in journal')
    switch (event.type) {
      case 'lane-ready': lane.status = 'ready'; break
      case 'lane-delivery': lane.receipt = event.receipt; break
      case 'lane-closing': lane.status = 'closing'; lane.closing = event; break
      case 'lane-closed': lane.status = lane.closing.cancel ? 'cancelled' : 'closed'; break
      default: throw new Error('Unknown delivery event in journal')
    }
  }
  return [...records.values()]
}

export function isFinal(plan, task) {
  return /^##\s+final verification wave\s*$/i.test(
    plan.source.split('\n').slice(0, task.line - 1).reverse().find(line => /^#{1,2}\s/.test(line))?.trim() ?? '')
}

export function qaReceipt(file) {
  const path = resolve(required(file, 'a final QA artifact path'))
  const actual = realpathSync(path)
  const name = relative(realpathSync(process.cwd()), actual)
  if (!name || name === '..' || name.startsWith('../') || name.startsWith('..\\') || isAbsolute(name)) {
    throw new Error('Save the final QA artifact inside the coordinating project')
  }
  const content = readText(actual)
  if (!content.trim()) throw new Error('Final QA artifact is empty')
  return { path: name, sha256: createHash('sha256').update(content).digest('hex') }
}

export function completionPolicy(policy, runLanes, qa) {
  if (policy.profile === 'light' && !qa) throw new Error('Light runs require final-qa with a real QA artifact.')
  if (policy.delivery !== 'direct' && !runLanes.some(lane => lane.status === 'closed' && lane.receipt)) {
    throw new Error('External delivery lacks a closed lane with a verified pull request.')
  }
  if (runLanes.some(lane => !['closed', 'cancelled'].includes(lane.status))) throw new Error('Close or cancel each owned worktree before completion.')
}
