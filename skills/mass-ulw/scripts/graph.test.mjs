import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('./graph.mjs', import.meta.url))

test('a failed sibling preserves the verified handoff and cannot submit a stale completion after retry', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'omo-dag-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe'],
  }))
  const job = (id, dependsOn = []) => ({ id, dependsOn, category: 'quick', prompt: 'TASK: ' + id })
  const file = join(cwd, 'graph.json')
  const definition = { key: 'graph', name: 'Build then consume', nodes: [job('build'), job('lint'), job('verify', ['build'])] }
  writeFileSync(file, JSON.stringify(definition))
  assert.deepEqual(run('start', file).ready, ['build', 'lint'])
  assert.throws(() => run('begin', 'graph', 'verify'))
  run('begin', 'graph', 'lint')
  run('fail', 'graph', 'lint', '1', 'lint failed')
  run('begin', 'graph', 'build')
  run('bind', 'graph', 'build', '1', 'host-child-id')
  const product = join(cwd, 'output.txt')
  writeFileSync(product, 'value=47')
  assert.deepEqual(run('done', 'graph', 'build', '1', product).ready, ['verify'])
  assert.deepEqual(run('done', 'graph', 'build', '1', product).ready, ['verify'])
  run('begin', 'graph', 'verify')
  assert.equal(readFileSync(product, 'utf8'), 'value=47')
  assert.equal(run('done', 'graph', 'verify', '1', 'value=47').status, 'failed')
  run('retry', 'graph', 'lint')
  assert.equal(run('begin', 'graph', 'lint').attempt, 2)
  assert.throws(() => run('done', 'graph', 'lint', '1', 'obsolete receipt'))
  assert.equal(run('done', 'graph', 'lint', '2', 'verified').status, 'completed')
  assert.equal(run('start', file).nodes.build.conversation, 'host-child-id')
  writeFileSync(file, JSON.stringify({ ...definition, nodes: [job('build', ['verify']), ...definition.nodes.slice(1)] }))
  assert.throws(() => run('check', file), /cycle/)
})
