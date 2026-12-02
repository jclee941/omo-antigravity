#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { open, readText } from '../../ulw-execute/scripts/journal.mjs'
import { compileDag } from './compiler.mjs'
import { load } from './library.mjs'

const usage = 'check FILE | start FILE | saved NAME [SUFFIX] | status KEY | begin KEY NODE | bind KEY NODE ATTEMPT CONVERSATION | done|fail KEY NODE ATTEMPT EVIDENCE | retry KEY NODE | amend FILE | pause|resume|cancel KEY REASON'
const nonempty = value => typeof value === 'string' && value.trim().length > 0
function checked(def) {
  if (!nonempty(def?.key) || !nonempty(def.name) || !Array.isArray(def.nodes)) throw new Error('Expected key, name and nodes')
  for (const node of def.nodes) {
    if (!nonempty(node?.id) || !nonempty(node.prompt)) throw new Error('Each node needs an id and prompt')
    const routeFields = ['category', 'subagent_type'].filter(field => node[field] !== undefined)
    if (routeFields.length !== 1 || !nonempty(node[routeFields[0]]) ||
      (node.model !== undefined && (!nonempty(node.model) || routeFields[0] !== 'subagent_type'))) {
      throw new Error('Use one category or subagent_type on node ' + node.id)
    }
    for (const field of ['dependsOn', 'load_skills']) {
      if (node[field] !== undefined && (!Array.isArray(node[field]) || !node[field].every(nonempty))) throw new Error('Invalid ' + field + ' on ' + node.id)
    }
  }
  const graph = compileDag(def)
  if (!graph.ok) throw new Error(graph.errors.map(e => e.code + ': ' + e.message).join('\n'))
  return graph
}

const fresh = (attempt = 0) => ({ state: 'pending', attempt })
function current(initial, events) {
  let def = initial
  let control = 'running'
  let reason
  const nodes = new Map(def.nodes.map(node => [node.id, fresh()]))
  const attempts = new Map()
  for (const event of events) {
    if (event.type === 'amend') {
      def = event.definition
      const keep = new Set(def.nodes.map(node => node.id))
      for (const id of nodes.keys()) if (!keep.has(id)) nodes.delete(id)
      for (const id of keep) if (!nodes.has(id)) nodes.set(id, fresh(attempts.get(id)))
    } else if (event.type === 'control') {
      control = event.state
      reason = event.reason
    } else {
      nodes.set(event.node, event.row)
      attempts.set(event.node, event.row.attempt)
    }
  }
  const ready = control !== 'running' ? [] : def.nodes.filter(node => nodes.get(node.id).state === 'pending'
    && (node.dependsOn ?? []).every(id => nodes.get(id).state === 'done')).map(node => node.id)
  return { def, control, reason, nodes, ready }
}

function snapshot(view) {
  const rows = [...view.nodes.values()]
  const status = view.control !== 'running' ? view.control
    : rows.every(row => row.state === 'done') ? 'completed'
    : !view.ready.length && rows.every(row => row.state !== 'running') && rows.some(row => row.state === 'failed') ? 'failed' : 'running'
  return { key: view.def.key, status, controlReason: view.reason, ready: view.ready, nodes: Object.fromEntries(view.nodes) }
}

function mutation(command, view, args, next) {
  const [id, attempt, evidence] = args
  if (command === 'amend') {
    if (view.control === 'cancelled' || [...view.nodes.values()].some(row => row.state === 'running')) throw new Error('Settle active children before amending a live run')
    for (const node of view.def.nodes) {
      if (view.nodes.get(node.id).state === 'done' && !isDeepStrictEqual(node, next.nodes.find(n => n.id === node.id))) {
        throw new Error('Completed node changed: ' + node.id + '. Start a new key for a new outcome.')
      }
    }
    return { type: 'amend', definition: next }
  }
  if (['pause', 'resume', 'cancel'].includes(command)) {
    if (args.length !== 1 || !nonempty(id)) throw new Error(usage)
    if (view.control === 'cancelled') throw new Error('Run is cancelled')
    if (command === 'cancel' && [...view.nodes.values()].some(row => row.state === 'running')) throw new Error('Settle running children before marking this run cancelled')
    return { type: 'control', state: { pause: 'paused', resume: 'running', cancel: 'cancelled' }[command], reason: id }
  }
  if (view.control === 'cancelled') throw new Error('Run is cancelled')
  const row = view.nodes.get(id)
  if (!row) throw new Error('Unknown node: ' + id)
  const event = patch => ({ type: command, node: id, row: patch })
  if (command === 'begin' && args.length === 1 && view.ready.includes(id)) return event({ state: 'running', attempt: row.attempt + 1 })
  if (command === 'retry' && args.length === 1 && row.state === 'failed') return event({ state: 'pending', attempt: row.attempt })
  if (['bind','done','fail'].includes(command) && args.length === 3 && nonempty(evidence)) {
    if (String(row.attempt) !== attempt) throw new Error('Stale attempt for ' + id)
    if (command === 'done' && row.state === 'done' && evidence === row.evidence) return null
    if (command === 'fail' && row.state === 'failed' && evidence === row.evidence) return null
    if (row.state !== 'running') throw new Error('Not the current running attempt for ' + id)
    if (command === 'bind') {
      if (row.conversation === evidence) return null
      if (row.conversation && row.conversation !== evidence) throw new Error('Attempt is already bound')
      return event({ ...row, conversation: evidence })
    }
    return event({ ...row, state: command === 'done' ? 'done' : 'failed', evidence })
  }
  throw new Error('Operation is ineligible for the current node state: ' + command + ' ' + id)
}

function run([command, target, ...args]) {
  if (!target || !['check','start','saved','amend','status','begin','bind','done','fail','retry','pause','resume','cancel'].includes(command)) throw new Error(usage)
  let def
  if (['check','start','saved','amend'].includes(command)) {
    if (args.length > (command === 'saved' ? 1 : 0)) throw new Error(usage)
    def = command === 'saved' ? load(target, { suffix: args[0] }) : JSON.parse(readText(target))
    const graph = checked(def)
    if (command === 'check') return { key: def.key, waves: graph.waves, criticalPath: graph.criticalPath, bottlenecks: graph.bottlenecks }
  }
  const key = def?.key ?? target
  const id = createHash('sha256').update(key).digest('hex')
  const starting = command === 'start' || command === 'saved'
  const journal = open('dag-runs', id, starting ? { schema: 1, id, definition: def } : undefined)
  const initial = journal.header.definition
  if (command === 'status' && args.length) throw new Error(usage)
  if (starting || command === 'status') {
    const view = current(initial, journal.read())
    if (starting && !isDeepStrictEqual(view.def, def)) throw new Error('Graph key already exists with a different definition')
    return snapshot(view)
  }
  const events = journal.update((_, history) => mutation(command, current(initial, history), args, def))
  const view = current(initial, events)
  if (command === 'begin') return { key, ...view.nodes.get(args[0]), node: view.def.nodes.find(node => node.id === args[0]) }
  return snapshot(view)
}
try { console.log(JSON.stringify(run(process.argv.slice(2)), null, 2)) }
catch (error) { console.error(error.message); process.exitCode = 1 }
