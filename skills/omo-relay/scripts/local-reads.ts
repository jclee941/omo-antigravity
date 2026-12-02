#!/usr/bin/env bun
import { connect } from '../../coding-agent-sessions/scripts/sdk.ts'
import { onThreads } from './sdk/index.ts'

const ids = process.argv.slice(2)
if (!ids.length || ids.some(id => !id.trim() || id.startsWith('-'))) {
  console.error('Usage: bun local-reads.ts AGY_SESSION_ID [AGY_SESSION_ID ...]')
  process.exitCode = 2
} else {
  const sessions = connect()
  const result = await onThreads(ids, async id => {
    const slice = await sessions.transcript.read({ source: ['agy'], session: id, from: 'tail', maxBytes: 8192 })
    if (slice.kind === 'error') return slice
    return { kind: 'ok', thread: slice.session?.id ?? id, path: slice.path, range: slice.range, truncated: slice.truncated, items: slice.events }
  }, { concurrency: 4 })
  console.log(JSON.stringify(result.outcomes, null, 2))
  if (!result.ok) process.exitCode = 1
}
