#!/usr/bin/env node
import { identifier, list, open, removeArchivedTeam, required } from '../../ulw-execute/scripts/journal.mjs'

const usage = 'list | init <team> "<objective>" | add <team> <member> "<scope>" "<deliverable>" | prompt <team> <member> | bind <team> <member> <conversation-id> | report|block|cancel <team> <member> "<evidence/reason>" | status|archive|delete <team>'
function roster(header, events) {
  const members = new Map()
  let status = 'active'
  for (const event of events) {
    if (event.type === 'archive') { status = 'archived'; continue }
    if (event.type === 'add') {
      members.set(event.member, { id: event.member, scope: event.scope, deliverable: event.deliverable, status: 'pending' })
      continue
    }
    const member = members.get(event.member)
    if (!member) throw new Error('Unknown member in event history')
    switch (event.type) {
      case 'bind':
        member.conversationId = event.conversationId
        member.status = 'active'
        delete member.reason
        break
      case 'report': member.status = 'reported'; member.evidence = event.detail; break
      case 'block': member.status = 'blocked'; member.reason = event.detail; break
      case 'cancel': member.status = 'cancelled'; member.reason = event.detail; break
      default: throw new Error('Unknown saved team event')
    }
  }
  return { teamId: header.id, objective: header.objective, status, members: [...members.values()], events }
}

function teamCommand([command, id, memberId, detail, output, ...extra]) {
  if (command === '--help') return usage
  if (command === 'list' && !id) return { teams: list('teams') }
  if (extra.length) throw new Error(usage)
  identifier(id)
  if (command === 'init' && !detail) {
    const objective = required(memberId, 'team objective')
    const journal = open('teams', id, { schema: 1, id, objective, createdAt: new Date().toISOString() })
    if (journal.header.objective !== objective) throw new Error('Existing team has a different objective')
    return roster(journal.header, journal.read())
  }
  const journal = open('teams', id)
  const current = roster(journal.header, journal.read())
  if (command === 'status' && !memberId) return current
  if (command === 'delete' && !memberId) {
    if (current.status !== 'archived') throw new Error('Archive the team before deletion.')
    removeArchivedTeam(id)
    return { deleted: id }
  }
  if (command === 'prompt' && !detail) {
    const member = current.members.find(item => item.id === memberId)
    if (!member) throw new Error('Member not found')
    return [
      'Team ' + id + '. Goal: ' + current.objective,
      'You own ' + member.scope + '. Return ' + member.deliverable + '.',
      'Workspace: ' + process.cwd() + '. Respect other members’ changes.',
      'Report findings, blockers and terminal evidence to the lead using the current Antigravity session.',
    ].join('\n')
  }
  const events = journal.update((header, history) => {
    const team = roster(header, history)
    if (command === 'archive' && !memberId) {
      if (team.status === 'archived') return null
      if (team.members.some(row => ['pending', 'active'].includes(row.status))) throw new Error('Resolve every outstanding member before archival.')
      return { type: 'archive' }
    }
    if (team.status === 'archived') throw new Error('The team is archived.')
    identifier(memberId)
    const member = team.members.find(row => row.id === memberId)
    if (command === 'add') {
      const scope = required(detail, 'ownership scope')
      const deliverable = required(output, 'deliverable')
      if (member?.scope === scope && member.deliverable === deliverable) return null
      if (member || team.members.some(row => row.scope === scope)) throw new Error('Duplicate member id or ownership scope')
      return { type: 'add', member: memberId, scope, deliverable }
    }
    if (!member || output) throw new Error(usage)
    if (command === 'bind') {
      const conversationId = required(detail, 'Antigravity conversation id')
      if (member.status === 'active' && member.conversationId === conversationId) return null
      if (!['pending', 'blocked'].includes(member.status)) throw new Error('Only pending or blocked members may be bound.')
      if (team.members.some(row => row.id !== memberId && row.conversationId === conversationId)) throw new Error('Conversation already bound to a different member')
      return { type: 'bind', member: memberId, conversationId }
    }
    if (!['report', 'block', 'cancel'].includes(command)) throw new Error(usage)
    const receipt = required(detail, 'evidence or reason')
    if (command === 'report' && member.status !== 'active') throw new Error('An active bound conversation is required to report delivery.')
    if (!['pending', 'active', 'blocked'].includes(member.status)) throw new Error('Member is already terminal.')
    return { type: command, member: memberId, detail: receipt }
  })
  return roster(journal.header, events)
}

try {
  const result = teamCommand(process.argv.slice(2))
  console.log(typeof result === 'string' ? result : JSON.stringify(result))
} catch (error) {
  console.error('team: ' + error.message)
  process.exitCode = 1
}
