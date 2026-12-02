import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const skills = fileURLToPath(new URL('../../', import.meta.url));
const fixture = join(skills, 'browser/fixtures/review.html');
const guard = join(skills, 'frontend/scripts/perfection/check-draft-guard.ts');
const reader = join(skills, 'ultimate-browsing/scripts/read-source.sh');
const feedReader = join(skills, 'ultimate-browsing/scripts/read-feed.py');
const designSearch = join(skills, 'frontend/references/ui-ux-db/scripts/search.py');
const detector = join(skills, 'frontend/scripts/detect/cli.ts');
const visual = fileURLToPath(new URL('./visual-qa.mjs', import.meta.url));
const capture = fileURLToPath(new URL('./capture.sh', import.meta.url));
const evidence = await mkdtemp(join(tmpdir(), 'omo-visual-qa-'));
const html = await readFile(fixture);
const server = createServer((request, response) => {
  switch (request.url) {
    case '/redirect':
      response.writeHead(302, { Location: '/review' }).end();
      break;
    case '/feed':
      response.writeHead(200, { 'Content-Type': 'application/atom+xml' })
        .end('<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>42</id><title>Document review</title><link href="/review"/></entry></feed>');
      break;
    case '/review':
      response.writeHead(200, { 'Content-Type': 'text/html' }).end(html);
      break;
    default:
      response.writeHead(403).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const browserEnvironment = { ...process.env, AGENT_BROWSER_SESSION: `omo-fixture-${process.pid}` };
const browser = (...args) => run('agent-browser', args, { env: browserEnvironment, timeout: 45_000 });
console.log(`Evidence: ${evidence}`);

try {
  const ok = await run('bash', [reader, origin + '/redirect', 'Document review', join(evidence, 'source')]);
  assert.equal(JSON.parse(ok.stdout).finalUrl, origin + '/review');
  assert.deepEqual(await readFile(join(evidence, 'source/body')), html);
  for (const [route, marker, directory, status] of [
    ['/review', 'absent identifier', 'wrong-body', 200],
    ['/denied', 'Document review', 'denied', 403],
  ]) {
    await assert.rejects(run('bash', [reader, origin + route, marker, join(evidence, directory)]), { code: 1 });
    const receipt = JSON.parse(await readFile(join(evidence, directory, 'receipt.json'), 'utf8'));
    assert.equal(receipt.httpStatus, status);
    assert.equal(receipt.markerFound, false);
  }

  await run('bash', [reader, origin + '/feed', 'Document review', join(evidence, 'feed')]);
  const feed = await run('python3', ['-B', feedReader, join(evidence, 'feed/body'), '42', '--base-url', origin]);
  assert.deepEqual(JSON.parse(feed.stdout), [{ id: '42', title: 'Document review', date: '', url: origin + '/review' }]);
  const search = await run('python3', ['-B', designSearch, 'accessible dashboard', '--domain', 'ux', '--json']);
  assert.equal(JSON.parse(search.stdout).domain, 'ux');
  assert.ok(JSON.parse(search.stdout).results.length > 0);
  // Synthetic long text exposes reflow defects on the otherwise narrow-viewport-safe fixture.
  await assert.rejects(run('bun', [detector, '--json', '--reflow', origin + '/review'], { timeout: 120_000 }), error => {
    if (error.code !== 1) return false;
    return JSON.parse(error.stdout).some(finding => finding.ruleId === 'viewport-reflow');
  });

  const clean = await run('bun', [guard, '--json', fixture]);
  assert.deepEqual(JSON.parse(clean.stdout), []);
  const draft = join(evidence, 'draft.html');
  await writeFile(draft, '<section class="stat"><strong>10x</strong><span>faster delivery</span></section>');
  await assert.rejects(run('bun', [guard, '--json', draft]), error =>
    error.code === 1 && JSON.parse(error.stdout).some(finding => finding.rule === 'vanity-stat'));

  try {
    await browser('open', origin + '/review');
    await browser('find', 'role', 'checkbox', 'check', '--name', 'Reviewed');
    await browser('wait', '--text', 'Review complete');
    assert.equal((await browser('get', 'text', '[role="status"]')).stdout.trim(), 'Review complete');
    await browser('screenshot', join(evidence, 'reviewed.png'));
  } finally {
    await browser('close');
  }

  const captures = join(evidence, 'captures');
  await run('bash', [capture, origin + '/review', 'main h1', captures], { timeout: 120_000 });
  for (const width of [390, 1440]) {
    const light = join(captures, `${width}-light.png`);
    const dark = join(captures, `${width}-dark.png`);
    const diff = JSON.parse((await run(process.execPath, [visual, 'image-diff', light, dark])).stdout);
    assert.equal(diff.dimensionsMatch, true);
    assert.equal(diff.reference.width, width);
    assert.equal(diff.reference.height, width === 390 ? 844 : 900);
    assert.ok(diff.diffPixels > 0);
    for (const theme of ['light', 'dark']) {
      const capturePrefix = join(captures, `${width}-${theme}`);
      const metrics = JSON.parse(await readFile(capturePrefix + '.json', 'utf8'));
      assert.equal(metrics.overflow, false);
      assert.match(await readFile(capturePrefix + '.txt', 'utf8'), /Document review/);
    }
  }
  const frame = join(evidence, 'frame.txt');
  await writeFile(frame, '문서 검토\ncomplete\n');
  const tui = JSON.parse((await run(process.execPath, [visual, 'tui-check', frame, '--cols', '7'])).stdout);
  assert.deepEqual(tui.overflowLines, [{ line: 1, width: 9 }, { line: 2, width: 8 }]);
  console.log('PASS: local browser interaction, source and feed receipts, design search, reflow detector and draft guard, four real captures, image and terminal evidence.');
} finally {
  server.close();
}
