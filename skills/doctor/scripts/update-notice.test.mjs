import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm, readdir, rename, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkForUpdate } from './update-notice.mjs';

const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgSign=false',
  '-c', 'user.email=fixture@localhost', '-c', 'user.name=Test fixture', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

async function commit(root, file, text) {
  await writeFile(join(root, file), text);
  git(root, 'add', '--', file);
  git(root, 'commit', '--quiet', '-m', file);
  return git(root, 'rev-parse', 'HEAD');
}

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'omo-update-notice-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const publisher = join(root, 'publisher');
  const checkout = join(root, 'consumer');
  const remote = join(root, 'remote.git');
  const dataDir = join(root, 'plugin-data');
  await mkdir(publisher);
  git(publisher, 'init', '--quiet', '-b', 'main');
  await commit(publisher, 'plugin.json', '{"name":"omo","version":"1.0.0"}\n');
  git(root, 'clone', '--quiet', '--no-local', '--bare', publisher, remote);
  git(publisher, 'remote', 'add', 'origin', remote);
  git(root, 'clone', '--quiet', '--no-local', remote, checkout);
  const publish = async () => {
    const head = await commit(publisher, 'new-version', 'remote tip\n');
    git(publisher, 'push', '--quiet', 'origin', 'main');
    return head;
  };
  return { checkout, dataDir, publish };
}

test('current remote and a branch without a tracking remote produce no notice', async t => {
  const fixture = await setup(t);
  assert.equal(await checkForUpdate(fixture), '');
  git(fixture.checkout, 'remote', 'remove', 'origin');
  assert.equal(await checkForUpdate({ ...fixture, dataDir: fixture.dataDir + '-other' }), '');
});

test('an unseen fast-forward produces one notice without importing the remote tip into the user checkout', async t => {
  const fixture = await setup(t);
  const oldRefs = git(fixture.checkout, 'show-ref');
  const tip = await fixture.publish();
  const notes = await Promise.all([checkForUpdate(fixture), checkForUpdate(fixture)]);
  assert.equal(notes.filter(note => note.includes(tip.slice(0, 8))).length, 1);
  assert.equal(await checkForUpdate(fixture), '');
  assert.equal(git(fixture.checkout, 'show-ref'), oldRefs);
  assert.equal(git(fixture.checkout, 'status', '--porcelain'), '');
  assert.throws(() => git(fixture.checkout, 'cat-file', '-e', tip));
  const [source] = await readdir(join(fixture.dataDir, 'update-checks'));
  const cache = join(fixture.dataDir, 'update-checks', source);
  const [bucket] = await readdir(cache);
  const oldBucket = join(cache, String(Number(bucket) - 2));
  await rename(join(cache, bucket), oldBucket);
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  await utimes(oldBucket, twoDaysAgo, twoDaysAgo);
  assert.match(await checkForUpdate(fixture), /scripts\/update\.sh/);
});

test('dirty and then diverged checkouts remain untouched and do not prompt to update', async t => {
  const fixture = await setup(t);
  await fixture.publish();
  await writeFile(join(fixture.checkout, 'local-changes'), 'unsaved\n');
  assert.equal(await checkForUpdate(fixture), '');
  assert.equal(git(fixture.checkout, 'status', '--porcelain'), '?? local-changes');
  const head = await commit(fixture.checkout, 'local-changes', 'independent work\n');
  assert.equal(await checkForUpdate(fixture), '');
  assert.equal(git(fixture.checkout, 'rev-parse', 'HEAD'), head);
});
