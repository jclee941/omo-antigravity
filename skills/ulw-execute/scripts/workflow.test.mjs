import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmod, mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const script = name => fileURLToPath(new URL(name, import.meta.url))
const workflow = script('./workflow.mjs')
const scaffold = script('../../ulw-plan/scripts/scaffold-plan.mjs')
const team = script('../../teammode/scripts/team.mjs')
const report = script('../../ulw-research/scripts/report-tools.mjs')

async function workspace(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'omo-agy-workflow-'))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  return {
    cwd,
    async cli(entry, ...args) { return (await run(process.execPath, [entry, ...args], { cwd })).stdout },
    async json(entry, ...args) { return JSON.parse(await this.cli(entry, ...args)) },
  }
}

test('scaffolding preserves a writable draft whose contents cannot be read', {
  skip: process.platform === 'win32' || process.getuid?.() === 0,
}, async t => {
  const work = await workspace(t)
  const drafts = join(work.cwd, '.omo/drafts')
  const draft = join(drafts, 'cache.md')
  await mkdir(drafts, { recursive: true })
  await writeFile(draft, 'Owner decisions\n')
  await chmod(draft, 0o200)
  await assert.rejects(work.cli(scaffold, 'cache', '--draft-only'), /EACCES/)
  await chmod(draft, 0o600)
  assert.equal(await readFile(draft, 'utf8'), 'Owner decisions\n')
})

test('an approved plan resumes concurrent tasks in fresh processes and refuses unfinished delivery', async t => {
  const work = await workspace(t)
  const planPath = join(work.cwd, '.omo/plans/cache.md')
  assert.deepEqual(await work.json(workflow, 'resume'), { runs: [] })
  await work.cli(scaffold, 'cache', '--clear', '--draft-only')
  await assert.rejects(readFile(planPath), { code: 'ENOENT' })
  await work.cli(scaffold, 'cache', '--clear')
  await assert.rejects(work.cli(workflow, 'start', 'first', 'cache'), /Fill the scaffold task/)
  const plan = '# Cache\n\n## Todos\n- [ ] 1. Load cache\n- [ ] 2. Save cache\n\n```\n- [ ] ignore sample\n```\n'
  await writeFile(planPath, plan)
  await work.cli(workflow, 'start', 'first', 'cache')
  await Promise.all(['1', '2'].map(id => work.cli(workflow, 'begin', 'first', id)))
  await Promise.all([
    work.cli(workflow, 'done', 'first', '1', 'CLI read produced cached value'),
    work.cli(workflow, 'block', 'first', '2', 'Disk is full'),
  ])
  const restored = (await work.json(workflow, 'resume')).runs[0]
  assert.deepEqual(restored.tasks.map(row => [row.id, row.status, row.note]), [
    ['1', 'done', 'CLI read produced cached value'], ['2', 'blocked', 'Disk is full'],
  ])
  await assert.rejects(work.cli(workflow, 'finish', 'first'), /blocked tasks/)
  assert.match(await work.cli(workflow, 'plan', 'first'), /- \[~\] 2\. Save cache/)
  await writeFile(planPath, plan + '- [ ] 3. Read both persisted values\n')
  await assert.rejects(work.cli(workflow, 'retry', 'first', '2', 'Disk freed'), /source plan changed/)
  await work.cli(workflow, 'sync', 'first')
  await work.cli(workflow, 'retry', 'first', '2', 'Disk freed')
  await Promise.all(['2', '3'].map(async id => {
    await work.cli(workflow, 'begin', 'first', id)
    await work.cli(workflow, 'done', 'first', id, 'Cache reopened with both expected values')
  }))
  const final = await work.json(workflow, 'finish', 'first')
  assert.deepEqual(final.tasks.map(row => row.status), ['done', 'done', 'done'])
  assert.deepEqual(await work.json(workflow, 'resume'), { runs: [] })
  assert.equal((await work.json(workflow, 'status', 'first')).events.at(-1).type, 'finish')
})

test('roster preserves independent conversation evidence and refuses premature archival', async t => {
  const work = await workspace(t)
  await work.cli(team, 'init', 'cache', 'Inspect the cache change')
  await Promise.all([
    work.cli(team, 'add', 'cache', 'loader', 'loader.js', 'trace the loader'),
    work.cli(team, 'add', 'cache', 'receipt', 'cache.log', 'verify the receipt'),
  ])
  assert.match(await work.cli(team, 'prompt', 'cache', 'loader'), /loader.js/)
  await work.cli(team, 'bind', 'cache', 'loader', 'fixture-conversation-a')
  await assert.rejects(work.cli(team, 'bind', 'cache', 'receipt', 'fixture-conversation-a'), /already bound/)
  await assert.rejects(work.cli(team, 'archive', 'cache'), /outstanding/)
  await work.cli(team, 'block', 'cache', 'loader', 'Waiting for loader source')
  const recovered = await work.json(team, 'bind', 'cache', 'loader', 'replacement-conversation')
  assert.equal(recovered.members.find(row => row.id === 'loader').reason, undefined)
  await work.cli(team, 'report', 'cache', 'loader', 'loader.js:23 reads ttl')
  await work.cli(team, 'block', 'cache', 'receipt', 'Missing fixture')
  const archived = await work.json(team, 'archive', 'cache')
  assert.equal(archived.status, 'archived')
  assert.equal(archived.members.find(row => row.id === 'loader').evidence, 'loader.js:23 reads ttl')
  assert.equal(archived.events.find(event => event.type === 'block' && event.member === 'loader').detail, 'Waiting for loader source')
  assert.equal((await work.json(team, 'status', 'cache')).members.find(row => row.id === 'receipt').reason, 'Missing fixture')
  await work.cli(team, 'delete', 'cache')
  assert.deepEqual(await work.json(team, 'list'), { teams: [] })
})

test('checkpoint writes refuse a symlinked state directory', async t => {
  const work = await workspace(t)
  const external = await workspace(t)
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  await writeFile(join(work.cwd, '.omo/plans/one.md'), '- [ ] 1. Check value\n')
  await symlink(external.cwd, join(work.cwd, '.omo/runs'), 'dir')
  await assert.rejects(work.cli(workflow, 'start', 'first', 'one'), /regular workspace directory/)
  await assert.rejects(readFile(join(external.cwd, 'first.json')), { code: 'ENOENT' })
})

test('research captures a primary artifact, binds a quotation and rejects a missing quote', async t => {
  const work = await workspace(t)
  const input = join(work.cwd, 'publication.html')
  await writeFile(input, '<article><p>The dose was stable throughout the trial.</p></article>')
  const common = ['--session-dir', work.cwd]
  await work.cli(report, 'source', 'snapshot', '--id', 'S1', '--html', input, '--provenance', 'primary', ...common)
  await work.cli(report, 'fact', 'quote', '--source', 'S1', '--match', 'stable throughout the trial', '--label', 'result', ...common)
  const ledger = JSON.parse(await readFile(join(work.cwd, 'fact-ledger.json'), 'utf8'))
  assert.match(JSON.stringify(ledger), /stable throughout the trial/)
  await assert.rejects(work.cli(report, 'fact', 'quote', '--source', 'S1', '--match', 'increased every day', '--label', 'wrong', ...common))
})

test('a missing checkpoint inside the history prevents a misleading resumed result', async t => {
  const work = await workspace(t)
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  await writeFile(join(work.cwd, '.omo/plans/one.md'), '- [ ] 1. Check value\n')
  await work.cli(workflow, 'start', 'first', 'one')
  await work.cli(workflow, 'begin', 'first', '1')
  await work.cli(workflow, 'done', 'first', '1', 'CLI printed the expected value')
  await rm(join(work.cwd, '.omo/runs/first.events/0000000001.json'))
  await work.cli(workflow, 'start', 'healthy', 'one')
  const active = await work.json(workflow, 'active')
  assert.deepEqual(active.runs, [{ runId: 'healthy', status: 'actionable' }])
  assert.equal(active.errors[0].runId, 'first')
  await work.cli(workflow, 'block', 'healthy', '1', 'Fixture is offline.')
  await writeFile(join(work.cwd, '.omo/runs/future.json'), JSON.stringify({ schema: 10, id: 'future' }))
  const indexed = await work.json(workflow, 'active')
  assert.deepEqual(indexed.runs, [{ runId: 'healthy', status: 'blocked' }])
  assert.deepEqual(indexed.errors.map(error => error.runId), ['first', 'future'])
  assert.match(indexed.errors[1].message, /Unrecognized journal header/)
  await writeFile(join(work.cwd, '.omo/runs/healthy.events/0000000001.json'), JSON.stringify({ type: 'finish' }))
  await assert.rejects(work.cli(workflow, 'status', 'healthy'), /Premature completion/)
  await assert.rejects(work.cli(workflow, 'resume', 'first'), /Incomplete journal/)
  await assert.rejects(work.cli(workflow, 'finish', 'first'), /Incomplete journal/)
})

test('previous checkmarks and changed acceptance criteria cannot reuse a current-run receipt', async t => {
  const work = await workspace(t)
  const dir = join(work.cwd, '.omo/plans')
  const path = join(dir, 'old.md')
  await mkdir(dir, { recursive: true })
  await writeFile(path, '- [x] 1. Inspect output\n  Expect two rows.\n')
  await work.cli(workflow, 'start', 'rerun', 'old')
  await assert.rejects(work.cli(workflow, 'finish', 'rerun'), /Unfinished/)
  await work.cli(workflow, 'begin', 'rerun', '1')
  await work.cli(workflow, 'done', 'rerun', '1', 'Observed exactly two output rows.')
  await writeFile(path, '- [x] 1. Inspect output\n  Expect three rows.\n')
  await assert.rejects(work.cli(workflow, 'sync', 'rerun'), /fresh evidence/)
})

const laneCli = script('./lane.mjs')

async function gitFixture(t) {
  const work = await workspace(t)
  const git = async (...args) => (await run('git', ['-C', work.cwd, ...args], { env: {
    ...process.env, GIT_AUTHOR_NAME: 'Local Test Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Local Test Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  } })).stdout.trim()
  await git('init', '--initial-branch=main')
  await git('-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-m', 'Initialize disposable fixture')
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  await writeFile(join(work.cwd, '.omo/plans/check.md'), '## Todos\n- [ ] 1. Check a value\n## Final verification wave\n- [ ] F3. Real manual QA\n')
  return { work, git }
}

test('light profile uses a single real Git checkout, a reusable final QA receipt and safe cleanup', async t => {
  const { work, git } = await gitFixture(t)
  const plan = [
    '## Todos', '```md', '## Final verification wave', '```', '- [ ] 1. Check a value',
    '## Final verification wave', '~~~md', '## Todos', '~~~', '- [ ] F3. Real manual QA',
  ].join('\n')
  await writeFile(join(work.cwd, '.omo/plans/check.md'), plan)
  await work.cli(workflow, 'start', 'one', 'check', '--light')
  const restored = (await work.json(workflow, 'resume', 'one')).runs[0]
  assert.equal(restored.policy.profile, 'light')
  await assert.rejects(work.cli(workflow, 'begin', 'one', '1'), /Prepare the task-owned/)
  await assert.rejects(work.cli(laneCli, 'one', 'prepare', 'other', 'HEAD'), /one lane named plan/)
  const tree = await work.json(laneCli, 'one', 'prepare', 'plan', 'HEAD')
  assert.equal(await git('-C', tree.path, 'branch', '--show-current'), tree.branch)
  assert.equal((await work.json(laneCli, 'one', 'prepare', 'plan', 'HEAD')).path, tree.path)
  await writeFile(join(work.cwd, 'qa.txt'), 'CLI read one fixture row; missing input returned exit 1.')
  const indexedStatus = async () => (await work.json(workflow, 'active')).runs[0].status
  await work.cli(workflow, 'block', 'one', '1', 'Waiting for the fixture')
  assert.equal(await indexedStatus(), 'blocked')
  await assert.rejects(work.cli(workflow, 'begin', 'one', 'F3'), /Use final-qa/)
  await assert.rejects(work.cli(workflow, 'final-qa', 'one', 'qa.txt'), /Implementation tasks are still open/)
  await work.cli(workflow, 'retry', 'one', '1', 'Fixture supplied')
  assert.equal(await indexedStatus(), 'actionable')
  await work.cli(workflow, 'begin', 'one', '1')
  await work.cli(workflow, 'done', 'one', '1')
  assert.equal(await indexedStatus(), 'actionable')
  await assert.rejects(work.cli(workflow, 'finish', 'one'), /final-qa/)
  const external = await workspace(t)
  await writeFile(join(external.cwd, 'borrowed.txt'), 'Evidence outside this project')
  await symlink(external.cwd, join(work.cwd, 'shortcut'), 'dir')
  await assert.rejects(work.cli(workflow, 'final-qa', 'one', 'shortcut/borrowed.txt'), /inside the coordinating project/)
  await work.cli(workflow, 'final-qa', 'one', 'qa.txt')
  await writeFile(join(tree.path, 'user-change'), 'preserve me')
  await assert.rejects(work.cli(laneCli, 'one', 'close', 'plan'), /preserving it/)
  assert.equal(await readFile(join(tree.path, 'user-change'), 'utf8'), 'preserve me')
  await rm(join(tree.path, 'user-change'))
  await work.cli(laneCli, 'one', 'close', 'plan')
  assert.equal(await git('for-each-ref', '--format=%(refname)', 'refs/heads/' + tree.branch), '')
  await writeFile(join(work.cwd, 'qa.txt'), 'Changed observation')
  await assert.rejects(work.cli(workflow, 'finish', 'one'), /artifact changed/)
  await work.cli(workflow, 'final-qa', 'one', 'qa.txt')
  assert.equal((await work.json(workflow, 'finish', 'one')).status, 'completed')
  assert.equal(await git('remote'), '')
})

test('external modes persist target and authorization, reject unsupported delivery and preserve borrowed branches', async t => {
  const { work, git } = await gitFixture(t)
  const supplied = join(work.cwd, 'borrowed')
  await git('worktree', 'add', '-b', 'user-owned', supplied, 'main')
  await assert.rejects(work.cli(workflow, 'start', 'release', 'check', '--ship'), /authorization/)
  for (const mode of ['make-pr', 'ship']) {
    const flags = ['--' + mode, '--repo', 'owner/example', '--base', 'main', '--authorization', 'User selected ' + mode + ' for owner/example']
    if (mode === 'make-pr') flags.push('--worktree', supplied)
    await work.cli(workflow, 'start', mode, 'check', ...flags)
    const saved = (await work.json(workflow, 'status', mode)).policy
    assert.equal(saved.delivery, mode)
    assert.equal(saved.repo, 'owner/example')
    assert.equal(saved.authorization, 'User selected ' + mode + ' for owner/example')
    await assert.rejects(work.cli(workflow, 'start', mode, 'check', '--light'), /different profile/)
    const lane = await work.json(laneCli, mode, 'prepare', 'wave-one', 'main')
    assert.equal(lane.owned, mode === 'ship')
    await assert.rejects(work.cli(laneCli, mode, 'close', 'wave-one'), /Observe the pull request/)
    await assert.rejects(work.cli(workflow, 'finish', mode), /verified pull request/)
    await work.cli(laneCli, mode, 'cancel', 'wave-one')
    if (mode === 'ship') {
      assert.equal(await git('for-each-ref', '--format=%(refname)', 'refs/heads/' + lane.branch), '')
    } else {
      assert.equal(await git('-C', supplied, 'branch', '--show-current'), 'user-owned')
    }
  }
  assert.equal(await git('remote'), '')
})

test('observed delivery must match the lane and ship distinguishes an open PR from its actual merge', async () => {
  const { verifyPull } = await import('./lane.mjs')
  const policy = { repo: 'example/project', base: 'main', delivery: 'make-pr' }
  const lane = { branch: 'omo/a/b' }
  const pr = { repo: policy.repo, headRepo: policy.repo, base: policy.base, head: lane.branch, headSha: 'abc', url: 'https://github.com/example/project/pull/7', state: 'OPEN', merged: false }
  assert.throws(() => verifyPull({ ...pr, checks: 'FAILURE' }, policy, lane, 'abc'), /checks/)
  assert.throws(() => verifyPull({ ...pr, reviewDecision: 'CHANGES_REQUESTED' }, policy, lane, 'abc'), /review/)
  assert.equal(verifyPull(pr, policy, lane, 'abc').url, pr.url)
  assert.throws(() => verifyPull({ ...pr, headRepo: 'other/fork' }, policy, lane, 'abc'), /differs/)
  assert.throws(() => verifyPull({ ...pr, base: 'other' }, policy, lane, 'abc'), /differs/)
  assert.throws(() => verifyPull(pr, policy, lane, 'old'), /differs/)
  const ship = { ...policy, delivery: 'ship' }
  assert.throws(() => verifyPull(pr, ship, lane, 'abc'), /observed merge/)
  assert.equal(verifyPull({ ...pr, merged: true, state: 'MERGED', mergeCommit: 'def' }, ship, lane, 'abc').mergeCommit, 'def')
})

test('closing a borrowed direct checkout requires clean changes integrated into the coordinating HEAD', async t => {
  const { work, git } = await gitFixture(t)
  const path = join(work.cwd, 'borrowed')
  await git('worktree', 'add', '-b', 'owned-elsewhere', path, 'main')
  await work.cli(workflow, 'start', 'direct', 'check', '--worktree', path)
  await work.cli(laneCli, 'direct', 'prepare', 'wave', 'main')
  await writeFile(join(path, 'changes.txt'), 'belongs to the borrower')
  await assert.rejects(work.cli(laneCli, 'direct', 'close', 'wave'), /preserving/)
  await git('-C', path, 'add', 'changes.txt')
  await git('-C', path, '-c', 'commit.gpgsign=false', 'commit', '-m', 'Exercise independent borrowed checkout')
  await assert.rejects(work.cli(laneCli, 'direct', 'close', 'wave'), /merge-base/)
  await git('merge', '--ff-only', 'owned-elsewhere')
  assert.equal((await work.json(laneCli, 'direct', 'close', 'wave')).status, 'closed')
  assert.equal(await git('-C', path, 'branch', '--show-current'), 'owned-elsewhere')
})

test('import-boulder adopts upstream v2 Boulder work, preserves sibling works, and marks completion back', async t => {
  const work = await workspace(t)
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  await writeFile(join(work.cwd, '.omo/plans/alpha.md'), '# Alpha\n\n## Todos\n- [ ] 1. Ship alpha\n')
  await writeFile(join(work.cwd, '.omo/plans/beta.md'), '# Beta\n\n## Todos\n- [ ] 1. Ship beta\n')
  const boulderPath = join(work.cwd, '.omo/boulder.json')
  await writeFile(boulderPath, JSON.stringify({
    schema_version: 2,
    active_work_id: 'alpha-11223344',
    works: {
      'alpha-11223344': {
        work_id: 'alpha-11223344',
        active_plan: '.omo/plans/alpha.md',
        plan_name: 'alpha',
        status: 'paused',
        started_at: '2026-12-02T00:00:00Z',
        session_ids: ['senpi:s-alpha'],
      },
      'beta-55667788': {
        work_id: 'beta-55667788',
        active_plan: '.omo/plans/beta.md',
        plan_name: 'beta',
        status: 'active',
        started_at: '2026-12-02T01:00:00Z',
        session_ids: ['senpi:s-beta'],
      },
    },
    active_plan: '.omo/plans/alpha.md',
    plan_name: 'alpha',
    status: 'paused',
    started_at: '2026-12-02T00:00:00Z',
    session_ids: ['senpi:s-alpha'],
  }, null, 2))

  const before = await work.json(workflow, 'active')
  assert.deepEqual(before.boulderWorks.map(item => item.workId), ['alpha-11223344', 'beta-55667788'])

  const adopted = await work.json(workflow, 'import-boulder')
  assert.equal(adopted.runId, 'alpha-11223344')
  assert.equal(adopted.boulderWorkId, 'alpha-11223344')
  assert.equal(adopted.planSlug, 'alpha')
  await work.cli(workflow, 'begin', 'alpha-11223344', '1')
  await work.cli(workflow, 'done', 'alpha-11223344', '1', 'Verified alpha end-to-end')
  await work.cli(workflow, 'finish', 'alpha-11223344')

  const afterBoulder = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.equal(afterBoulder.schema_version, 2)
  assert.equal(afterBoulder.works['alpha-11223344'].status, 'completed')
  assert.ok(afterBoulder.works['alpha-11223344'].ended_at)
  assert.equal(afterBoulder.works['beta-55667788'].status, 'active')
  assert.equal(afterBoulder.active_work_id, 'beta-55667788')
  assert.equal(afterBoulder.plan_name, 'beta')
})

test('start --sync-boulder mirrors Antigravity run lifecycle to .omo/boulder.json and refuses symlinked boulder files', async t => {
  const work = await workspace(t)
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  await writeFile(join(work.cwd, '.omo/plans/gamma.md'), '# Gamma\n\n## Todos\n- [ ] 1. Verify gamma\n')
  const boulderPath = join(work.cwd, '.omo/boulder.json')

  const started = await work.json(workflow, 'start', 'gamma-run', 'gamma', '--sync-boulder')
  assert.equal(started.boulderWorkId, 'gamma-run')
  const mid = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.equal(mid.schema_version, 2)
  assert.equal(mid.active_work_id, 'gamma-run')
  assert.equal(mid.works['gamma-run'].status, 'active')

  await work.cli(workflow, 'begin', 'gamma-run', '1')
  await work.cli(workflow, 'done', 'gamma-run', '1', 'Gamma verified')
  await work.cli(workflow, 'finish', 'gamma-run')
  const done = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.equal(done.works['gamma-run'].status, 'completed')
  assert.ok(done.works['gamma-run'].ended_at)

  // Repeating start or finish on an already completed Boulder-backed run must preserve completion and ended_at.
  const repeated = await work.json(workflow, 'start', 'gamma-run', 'gamma', '--sync-boulder')
  assert.equal(repeated.status, 'completed')
  const repeatedPlain = await work.json(workflow, 'start', 'gamma-run', 'gamma')
  assert.equal(repeatedPlain.status, 'completed')
  await work.cli(workflow, 'finish', 'gamma-run')
  const stillDone = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.equal(stillDone.works['gamma-run'].status, 'completed')
  assert.equal(stillDone.works['gamma-run'].ended_at, done.works['gamma-run'].ended_at)

  // Starting a different plan or resurrecting a completed upstream work with an existing Boulder ID must fail without mutating Boulder or creating an orphan run.
  await writeFile(join(work.cwd, '.omo/plans/delta.md'), '# Delta\n\n## Todos\n- [ ] 1. Verify delta\n')
  await assert.rejects(work.cli(workflow, 'start', 'gamma-run', 'delta', '--sync-boulder'), /already belongs to/)
  await writeFile(boulderPath, JSON.stringify({
    schema_version: 2,
    active_work_id: 'upstream-old',
    works: {
      'upstream-old': {
        work_id: 'upstream-old',
        active_plan: '.omo/plans/gamma.md',
        plan_name: 'gamma',
        status: 'active',
        started_at: '2026-12-03T00:00:00Z',
        session_ids: ['senpi:s1'],
      },
      'upstream-done': {
        work_id: 'upstream-done',
        active_plan: '.omo/plans/gamma.md',
        plan_name: 'gamma',
        status: 'completed',
        started_at: '2026-12-03T00:00:00Z',
        ended_at: '2026-12-03T01:00:00Z',
        session_ids: ['senpi:s2'],
      },
    },
    active_plan: '.omo/plans/gamma.md',
    plan_name: 'gamma',
    status: 'active',
    started_at: '2026-12-03T00:00:00Z',
    session_ids: ['senpi:s1'],
  }, null, 2))
  await assert.rejects(work.cli(workflow, 'start', 'upstream-old', 'delta', '--sync-boulder'), /already belongs to plan gamma/)
  await assert.rejects(work.cli(workflow, 'start', 'upstream-done', 'gamma', '--sync-boulder'), /already completed/)
  const intact = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.equal(intact.works['upstream-old'].plan_name, 'gamma')
  assert.equal(intact.works['upstream-old'].active_plan, '.omo/plans/gamma.md')
  assert.equal(intact.works['upstream-done'].status, 'completed')
  assert.equal(intact.works['upstream-done'].ended_at, '2026-12-03T01:00:00Z')
  assert.deepEqual((await work.json(workflow, 'active')).runs, [])

  // Malformed, truncated, or non-object .omo/boulder.json must be refused without overwriting it or creating an orphan run.
  const truncatedBoulder = '{"schema_version":2,"works":{"keep":{"plan_name":"gamma"'
  await writeFile(boulderPath, truncatedBoulder)
  await assert.rejects(work.cli(workflow, 'start', 'gamma-corrupt', 'gamma', '--sync-boulder'), /unreadable Boulder state/)
  assert.equal(await readFile(boulderPath, 'utf8'), truncatedBoulder)
  assert.deepEqual((await work.json(workflow, 'active')).runs, [])

  const badWorksBoulder = '{"schema_version":2,"works":[]}'
  await writeFile(boulderPath, badWorksBoulder)
  await assert.rejects(work.cli(workflow, 'start', 'gamma-corrupt', 'gamma', '--sync-boulder'), /invalid Boulder state/)
  assert.equal(await readFile(boulderPath, 'utf8'), badWorksBoulder)
  assert.deepEqual((await work.json(workflow, 'active')).runs, [])

  // Symlinked .omo/boulder.json must be refused cleanly without creating an orphan run.
  const external = await workspace(t)
  const outside = join(external.cwd, 'escape.json')
  await writeFile(outside, '{}')
  await rm(boulderPath)
  await symlink(outside, boulderPath)
  await assert.rejects(work.cli(workflow, 'start', 'gamma-2', 'gamma', '--sync-boulder'), /symlinked Boulder/)
  assert.deepEqual((await work.json(workflow, 'active')).runs, [])
})

test('import-boulder rejects incompatible existing runs before modifying Boulder state', async t => {
  const work = await workspace(t)
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  await writeFile(join(work.cwd, '.omo/plans/alpha.md'), '# Alpha\n\n## Todos\n- [ ] 1. Ship alpha\n')
  const boulderPath = join(work.cwd, '.omo/boulder.json')
  const initialBoulder = {
    schema_version: 2,
    active_work_id: 'alpha-work',
    works: {
      'alpha-work': {
        work_id: 'alpha-work',
        active_plan: '.omo/plans/alpha.md',
        plan_name: 'alpha',
        status: 'paused',
        started_at: '2026-12-02T00:00:00Z',
        session_ids: ['senpi:s1'],
      },
      'alpha-other': {
        work_id: 'alpha-other',
        active_plan: '.omo/plans/alpha.md',
        plan_name: 'alpha',
        status: 'paused',
        started_at: '2026-12-02T01:00:00Z',
        session_ids: ['senpi:s2'],
      },
    },
    active_plan: '.omo/plans/alpha.md',
    plan_name: 'alpha',
    status: 'paused',
    started_at: '2026-12-02T00:00:00Z',
    session_ids: ['senpi:s1'],
  }
  await writeFile(boulderPath, JSON.stringify(initialBoulder, null, 2))

  // Ordinary run without Boulder binding must reject import into the same run id without mutating boulder.json.
  await work.cli(workflow, 'start', 'plain-run', 'alpha')
  await assert.rejects(work.cli(workflow, 'import-boulder', 'alpha-work', 'plain-run'), /different Boulder binding/)
  assert.equal(JSON.parse(await readFile(boulderPath, 'utf8')).works['alpha-work'].status, 'paused')

  // Run bound to alpha-work must reject importing alpha-other into it or re-starting with mismatched --sync-boulder binding.
  await work.cli(workflow, 'import-boulder', 'alpha-work', 'bound-run')
  await assert.rejects(work.cli(workflow, 'import-boulder', 'alpha-other', 'bound-run'), /different Boulder binding/)
  assert.equal(JSON.parse(await readFile(boulderPath, 'utf8')).works['alpha-other'].status, 'paused')
  await assert.rejects(work.cli(workflow, 'start', 'bound-run', 'alpha', '--sync-boulder'), /different Boulder binding/)

  // Completing bound-run and re-importing into the same completed run id must fail without mutating Boulder state.
  await work.cli(workflow, 'begin', 'bound-run', '1')
  await work.cli(workflow, 'done', 'bound-run', '1', 'Completed bound-run')
  await work.cli(workflow, 'finish', 'bound-run')
  const pausedAgain = JSON.parse(await readFile(boulderPath, 'utf8'))
  pausedAgain.works['alpha-work'].status = 'paused'
  await writeFile(boulderPath, JSON.stringify(pausedAgain, null, 2))
  await assert.rejects(work.cli(workflow, 'import-boulder', 'alpha-work', 'bound-run'), /already completed/)
  assert.equal(JSON.parse(await readFile(boulderPath, 'utf8')).works['alpha-work'].status, 'paused')
})

test('concurrent Boulder synchronizations preserve every work without lost updates and recover stale locks', async t => {
  const work = await workspace(t)
  await mkdir(join(work.cwd, '.omo/plans'), { recursive: true })
  const names = ['w1', 'w2', 'w3', 'w4', 'w5']
  await Promise.all(names.map(name =>
    writeFile(join(work.cwd, '.omo/plans', name + '.md'), `# ${name}\n\n## Todos\n- [ ] 1. Complete ${name}\n`)))

  // Seed a stale lock held by a dead process to prove safe stale-lock recovery.
  const dead = await run(process.execPath, ['-e', 'console.log(process.pid)'])
  const deadPid = Number(dead.stdout.trim())
  await writeFile(join(work.cwd, '.omo/.boulder.lock'), JSON.stringify({ pid: deadPid, nonce: 'stale', createdAt: Date.now() }) + '\n')

  await Promise.all(names.map(name => work.cli(workflow, 'start', name, name, '--sync-boulder')))
  const boulderPath = join(work.cwd, '.omo/boulder.json')
  const afterStarts = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.deepEqual(Object.keys(afterStarts.works).sort(), names)
  for (const name of names) assert.equal(afterStarts.works[name].status, 'active')

  await Promise.all(names.map(async name => {
    await work.cli(workflow, 'begin', name, '1')
    await work.cli(workflow, 'done', name, '1', `Verified ${name}`)
  }))
  await Promise.all(names.map(name => work.cli(workflow, 'finish', name)))

  const afterFinish = JSON.parse(await readFile(boulderPath, 'utf8'))
  assert.deepEqual(Object.keys(afterFinish.works).sort(), names)
  for (const name of names) {
    assert.equal(afterFinish.works[name].status, 'completed')
    assert.ok(afterFinish.works[name].ended_at)
  }
  await assert.rejects(readFile(join(work.cwd, '.omo/.boulder.lock')), { code: 'ENOENT' })
})
