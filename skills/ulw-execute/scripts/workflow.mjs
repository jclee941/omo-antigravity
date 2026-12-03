#!/usr/bin/env node
import { isAbsolute } from 'node:path'
import { assertBoulderWorkCompatible, readActiveBoulderWorks, sanitizeRunIdFromWorkId, syncBoulderWork } from './boulder.mjs'
import { identifier, list, open, removeUnstartedRun, required } from './journal.mjs'
import { options, completionPolicy, isFinal, lanes, qaReceipt } from './delivery.mjs'
import { extendsPlan, readPlan, storedPlan } from './plan.mjs'

const usage = 'active | start <run> <plan-slug> [--light] [--sync-boulder] [--make-pr|--ship --repo OWNER/REPO --base BRANCH --authorization QUOTE] [--worktree PATH] | import-boulder [work-id] [run-id] | final-qa <run> <artifact> | resume [run] | status|plan|sync|finish <run> | begin <run> <task> | done|block|retry <run> <task> "<evidence or reason>"'
const transitions = { begin: ['pending', 'in_progress'], done: ['in_progress', 'done'], block: ['pending', 'in_progress', 'blocked'], retry: ['blocked'] }

function state(header, events) {
  const slug = identifier(header.planSlug)
  let plan = storedPlan(slug, header.plan)
  const tasks = new Map(plan.tasks.map(task => [task.id, { ...task }]))
  let status = 'active'
  const policy = header.policy ?? options()
  let finalQA = null
  for (const event of events) {
    if (status === 'completed') throw new Error('Unexpected event after completion')
    if (event.type.startsWith('lane-')) continue
    switch (event.type) {
      case 'final-qa':
        if (policy.profile !== 'light' || [...tasks.values()].some(task => task.status !== 'done' && !isFinal(plan, task))) {
          throw new Error('Final QA requires completed light-profile implementation tasks.')
        }
        if (!event.receipt?.path || !/^[0-9a-f]{64}$/.test(event.receipt.sha256)) throw new Error('Invalid final QA receipt')
        finalQA = event.receipt
        for (const task of tasks.values()) {
          if (isFinal(plan, task)) { task.status = 'done'; task.note = finalQA.path }
        }
        break
      case 'sync': {
        const updated = storedPlan(slug, event.plan)
        if (!extendsPlan(plan, updated)) throw new Error('Invalid plan extension in journal')
        plan = updated
        finalQA = null
        for (const row of plan.tasks) {
          const previous = tasks.get(row.id)
          tasks.set(row.id, previous ? { ...row, status: previous.status, note: previous.note } : { ...row })
        }
        break
      }
      case 'finish':
        if ([...tasks.values()].some(task => task.status !== 'done')) throw new Error('Premature completion in journal')
        completionPolicy(policy, lanes(events), finalQA)
        status = 'completed'
        break
      case 'begin':
      case 'done':
      case 'retry':
      case 'block': {
        const task = tasks.get(event.task)
        if (!task) throw new Error('Unknown task in saved event: ' + event.task)
        if (!transitions[event.type].includes(task.status)) throw new Error('Invalid stored task transition: ' + event.type)
        if (event.type !== 'begin' && !(event.type === 'done' && policy.profile === 'light')) required(event.note, 'saved evidence or reason')
        task.status = { begin: 'in_progress', done: 'done', retry: 'pending', block: 'blocked' }[event.type]
        if (event.note) task.note = event.note
        break
      }
      default: throw new Error('Unknown saved event: ' + event.type)
    }
  }
  return { runId: header.id, planSlug: header.planSlug, planPath: '.omo/plans/' + header.planSlug + '.md',
    ...(header.boulderWorkId ? { boulderWorkId: header.boulderWorkId } : {}),
    status, policy, lanes: lanes(events), finalQA, plan, tasks: [...tasks.values()], events }
}

function summary(run) {
  const { plan, events, ...rest } = run
  return { ...rest, planDigest: plan.digest, events: events.map(({ plan: syncedPlan, ...e }) => syncedPlan ? { ...e, planDigest: syncedPlan.digest } : e) }
}

function isRunBlocked(run) {
  let remaining = run.tasks.filter(task => task.status !== 'done')
  if (!remaining.some(task => task.status === 'blocked')) return false
  if (run.policy.profile === 'light') {
    const implementation = remaining.filter(task => !isFinal(run.plan, task))
    if (implementation.length) remaining = implementation
  }
  return remaining.every(task => task.status === 'blocked')
}

function resume(id) {
  const ids = id ? [identifier(id)] : list('runs')
  const runs = ids.map(key => {
    const journal = open('runs', key)
    return state(journal.header, journal.read())
  }).filter(run => run.status !== 'completed')
  const boulderWorks = id ? [] : readActiveBoulderWorks(process.cwd())
  return { runs: runs.map(summary), ...(boulderWorks.length ? { boulderWorks } : {}) }
}

function importBoulder(workIdArg, runIdArg) {
  const works = readActiveBoulderWorks(process.cwd())
  if (!works.length) throw new Error('No active or paused upstream Boulder work in .omo/boulder.json.')
  let work
  if (workIdArg) {
    work = works.find(item => item.workId === workIdArg)
    if (!work) throw new Error('Unknown or inactive Boulder work: ' + workIdArg)
  } else if (works.length === 1) {
    work = works[0]
  } else {
    work = works.find(item => item.isActiveMirror)
    if (!work) throw new Error('Multiple Boulder works exist; specify one work id: ' + works.map(item => item.workId).join(', '))
  }
  const runId = runIdArg ? identifier(runIdArg) : sanitizeRunIdFromWorkId(work.workId)
  const plan = readPlan(work.planSlug)
  const policy = options(work.worktreePath && isAbsolute(work.worktreePath) ? ['--worktree', work.worktreePath, '--sync-boulder'] : ['--sync-boulder'])
  const journal = open('runs', runId, {
    schema: 1, id: runId, planSlug: work.planSlug, plan, policy,
    boulderWorkId: work.workId, createdAt: new Date().toISOString(),
  })
  if (journal.header.planSlug !== work.planSlug) throw new Error('Run id already belongs to ' + journal.header.planSlug)
  if (journal.header.boulderWorkId !== work.workId) {
    throw new Error('Run id already exists with a different Boulder binding (' + (journal.header.boulderWorkId ?? 'none') + '). Choose a fresh run id.')
  }
  if (JSON.stringify(journal.header.policy ?? options()) !== JSON.stringify(policy)) {
    throw new Error('Run already has a different profile or delivery scope.')
  }
  const runState = state(journal.header, journal.read())
  if (runState.status === 'completed') {
    throw new Error('Run id is already completed; choose a fresh run id.')
  }
  try {
    syncBoulderWork(process.cwd(), { workId: work.workId, planSlug: work.planSlug, status: 'active', worktreePath: policy.existingWorktree, allowCompleted: false })
  } catch (error) {
    if (journal.created) removeUnstartedRun(runId)
    throw error
  }
  return summary(runState)
}

function main([command, runId, taskId, ...tail]) {
  const [note, ...extra] = tail
  if (command === '--help') return usage
  if (command !== 'start' && extra.length) throw new Error(usage)
  if (command === 'import-boulder' && !tail.length) return importBoulder(runId, taskId)
  if (command === 'active' && !runId) {
    const runs = []
    const errors = []
    for (const id of list('runs')) {
      try {
        const journal = open('runs', id)
        const run = state(journal.header, journal.read())
        if (run.status === 'completed') continue
        runs.push({ runId: id, status: isRunBlocked(run) ? 'blocked' : 'actionable', ...(run.boulderWorkId ? { boulderWorkId: run.boulderWorkId } : {}) })
      } catch (error) {
        errors.push({ runId: id, message: error.message })
      }
    }
    const boulderWorks = readActiveBoulderWorks(process.cwd())
    return { runs, errors, ...(boulderWorks.length ? { boulderWorks } : {}) }
  }
  if (command === 'resume' && !taskId) return resume(runId)
  if (!runId) throw new Error(usage)
  identifier(runId)
  if (command === 'start') {
    const policy = options(tail)
    const planSlug = identifier(taskId)
    const plan = readPlan(planSlug)
    if (policy.syncBoulder && !list('runs').includes(runId)) {
      assertBoulderWorkCompatible(process.cwd(), runId, planSlug, { allowCompleted: false })
    }
    const header = {
      schema: 1, id: runId, planSlug, plan, policy,
      ...(policy.syncBoulder ? { boulderWorkId: runId } : {}),
      createdAt: new Date().toISOString(),
    }
    const journal = open('runs', runId, header)
    if (tail.length && JSON.stringify(journal.header.policy ?? options()) !== JSON.stringify(policy)) throw new Error('Run already has a different profile or delivery scope.')
    if (journal.header.planSlug !== planSlug) throw new Error('Run id already belongs to ' + journal.header.planSlug)
    if (policy.syncBoulder && journal.header.boulderWorkId !== runId) {
      throw new Error('Run id already exists with a different Boulder binding (' + (journal.header.boulderWorkId ?? 'none') + ').')
    }
    const runState = state(journal.header, journal.read())
    if (journal.header.boulderWorkId && runState.status !== 'completed') {
      try {
        syncBoulderWork(process.cwd(), {
          workId: journal.header.boulderWorkId,
          planSlug,
          status: 'active',
          worktreePath: runState.policy?.existingWorktree ?? null,
          allowCompleted: false,
        })
      } catch (error) {
        if (journal.created) removeUnstartedRun(runId)
        throw error
      }
    }
    return summary(runState)
  }
  const journal = open('runs', runId)
  if (command === 'status' && !taskId) return summary(state(journal.header, journal.read()))
  if (command === 'plan' && !taskId) {
    const run = state(journal.header, journal.read())
    const lines = run.plan.source.split('\n')
    for (const task of run.tasks) {
      const mark = { pending: ' ', in_progress: ' ', done: 'x', blocked: '~' }[task.status]
      lines[task.line - 1] = lines[task.line - 1].replace(/^- \[.\]/, '- [' + mark + ']')
    }
    return lines.join('\n')
  }
  const history = journal.update((header, events) => {
    const run = state(header, events)
    if (command === 'finish' && !taskId && run.status === 'completed') return null
    if (run.status !== 'active') throw new Error('The run is already complete.')
    const current = readPlan(header.planSlug)
    if (command === 'sync' && !taskId) {
      if (run.plan.digest === current.digest) return null
      if (!extendsPlan(run.plan, current)) {
        throw new Error('Sync only adds tasks. Changed existing requirements need a fresh run and fresh evidence.')
      }
      return { type: 'sync', plan: current }
    }
    if (run.plan.digest !== current.digest) throw new Error('The source plan changed. Inspect it and sync the run.')
    if (command === 'final-qa' && taskId && !note) {
      if (run.policy.profile !== 'light') throw new Error('final-qa is the light profile consolidation step.')
      if (run.tasks.some(task => task.status !== 'done' && !isFinal(run.plan, task))) throw new Error('Implementation tasks are still open.')
      return { type: 'final-qa', receipt: qaReceipt(taskId) }
    }
    if (command === 'finish' && !taskId) {
      completionPolicy(run.policy, run.lanes, run.finalQA)
      if (run.finalQA && qaReceipt(run.finalQA.path).sha256 !== run.finalQA.sha256) throw new Error('Final QA artifact changed; rerun final-qa.')
      if (!run.tasks.every(task => task.status === 'done')) throw new Error('Unfinished or blocked tasks prevent completion.')
      return { type: 'finish' }
    }
    if (!Object.hasOwn(transitions, command) || !taskId) throw new Error(usage)
    const task = run.tasks.find(row => row.id === taskId)
    if (!task) throw new Error('Unknown task: ' + taskId)
    if (command === 'begin' && (run.policy.delivery !== 'direct' || run.policy.existingWorktree || run.policy.profile === 'light') &&
        !run.lanes.some(lane => lane.status === 'ready')) throw new Error('Prepare the task-owned delivery lane before dispatch.')
    if (command === 'begin' && run.policy.profile === 'light' && isFinal(run.plan, task)) throw new Error('Use final-qa for the light profile final verification wave.')
    if (command === 'begin' && note !== undefined) throw new Error(usage)
    const optional = command === 'begin' || (command === 'done' && run.policy.profile === 'light')
    const detail = optional ? note : required(note, 'evidence or reason')
    if (!transitions[command].includes(task.status)) throw new Error('Cannot ' + command + ' a ' + task.status + ' task')
    if (command === 'begin' && task.status === 'in_progress') return null
    if ((command === 'done' && task.status === 'done') || (command === 'block' && task.status === 'blocked')) {
      if (detail === task.note) return null
      throw new Error('A different receipt is already recorded for ' + task.id)
    }
    return { type: command, task: task.id, note: detail }
  })
  const finalState = state(journal.header, history)
  if (command === 'finish' && finalState.status === 'completed' && journal.header.boulderWorkId) {
    syncBoulderWork(process.cwd(), {
      workId: journal.header.boulderWorkId,
      planSlug: journal.header.planSlug,
      status: 'completed',
      worktreePath: finalState.policy?.existingWorktree ?? null,
    })
  }
  return summary(finalState)
}

try {
  const result = main(process.argv.slice(2))
  console.log(typeof result === 'string' ? result : JSON.stringify(result))
} catch (error) {
  console.error('workflow: ' + error.message)
  process.exitCode = 1
}
