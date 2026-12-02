import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const day = 24 * 60 * 60 * 1000;

async function claimCheck(dataDir, source) {
  const key = createHash('sha256').update(source).digest('hex');
  const directory = join(dataDir, 'update-checks', key);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const now = Date.now();
  const today = String(Math.floor(now / day));
  const entries = await readdir(directory);
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      if (now - (await stat(join(directory, entry))).mtimeMs < day) return false;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  try {
    // A day bucket makes concurrent claims exclusive and a crashed claimant expires on its own.
    await writeFile(join(directory, today), '', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code === 'EEXIST') return false;
    throw error;
  }
  await Promise.all(entries.filter(entry => /^\d+$/.test(entry) && entry !== today)
    .map(entry => rm(join(directory, entry), { force: true })));
  return true;
}

/** Return a SessionStart note for a verified fast-forward. All Git writes target a disposable bare repository. */
export async function checkForUpdate({ checkout, dataDir }) {
  if (!checkout || !dataDir) return '';
  const deadline = Date.now() + 4500;
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
  const env = { ...inherited, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0',
    GIT_ASKPASS: 'false', SSH_ASKPASS: 'false', GCM_INTERACTIVE: 'Never',
    GIT_SSH_COMMAND: 'ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o UpdateHostKeys=no -o ConnectTimeout=2' };
  const git = async (cwd, ...args) => {
    const timeout = deadline - Date.now();
    if (timeout <= 0) throw new Error('Update check timed out');
    const { stdout } = await exec('git', ['-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false',
      '-c', 'core.hooksPath=/dev/null', '-c', 'gc.auto=0',
      ...(cwd === scratch && args[0] !== 'init' ? ['--git-dir', scratch] : []), ...args], { cwd, env, timeout, maxBuffer: 256 * 1024 });
    return stdout.trim();
  };
  let scratch;
  try {
    const root = await realpath(checkout);
    if (JSON.parse(await readFile(join(root, 'plugin.json'), 'utf8')).name !== 'omo') return '';
    const relativeData = relative(root, resolve(dataDir));
    if (relativeData !== '..' && !relativeData.startsWith('..' + sep) && !isAbsolute(relativeData)) return '';
    const branch = await git(root, 'symbolic-ref', '--quiet', '--short', 'HEAD');
    const ref = await git(root, 'config', '--get', `branch.${branch}.merge`);
    if (!ref.startsWith('refs/heads/')) return '';
    const remote = await git(root, 'config', '--get', `branch.${branch}.remote`);
    if (remote === '.') return '';
    const url = await git(root, 'remote', 'get-url', '--', remote);
    if (await git(root, 'status', '--porcelain=v1', '--untracked-files=normal')) return '';
    if (!await claimCheck(dataDir, JSON.stringify([root, url, ref]))) return '';
    const local = await git(root, 'rev-parse', 'HEAD');
    const listing = await git(root, 'ls-remote', '--exit-code', '--refs', '--', remote, ref);
    const [tip, remoteRef] = listing.split('\t');
    if (remoteRef !== ref || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(tip) || tip === local) return '';

    // Compare in a separate object store so lazy fetches and remote refs cannot modify the source checkout.
    scratch = await mkdtemp(join(dataDir, 'compare-'));
    await git(scratch, 'init', '--bare', '--template=', '--quiet', '--object-format=' + (local.length === 64 ? 'sha256' : 'sha1'));
    const objects = await git(root, 'rev-parse', '--path-format=absolute', '--git-path', 'objects');
    await writeFile(join(scratch, 'objects/info/alternates'), objects + '\n', { mode: 0o600 });
    try {
      await git(scratch, 'cat-file', '-e', tip + '^{commit}');
    } catch (error) {
      if (error.killed || typeof error.code !== 'number') throw error;
      await git(scratch, 'update-ref', 'refs/heads/local-base', local);
      const source = /^(?:[\w+.-]+:\/\/|[^/]+:)/.test(url) || isAbsolute(url) ? url : resolve(root, url);
      await git(scratch, 'fetch', '--quiet', '--no-tags', '--no-recurse-submodules', '--filter=tree:0', '--', source, ref);
      if (await git(scratch, 'rev-parse', 'FETCH_HEAD') !== tip) return '';
    }
    await git(scratch, 'merge-base', '--is-ancestor', local, tip);
    if (await git(root, 'rev-parse', 'HEAD') !== local || await git(root, 'symbolic-ref', '--quiet', '--short', 'HEAD') !== branch) return '';
    if (await git(root, 'status', '--porcelain=v1', '--untracked-files=normal')) return '';
    return `OmO update available (${local.slice(0, 8)} → ${tip.slice(0, 8)}). Run bash scripts/update.sh from your OmO checkout to install it.`;
  } catch {
    // Network failures, dirty or untracked branches, and unusable cache paths leave an optional hook quiet.
    return '';
  } finally {
    if (scratch) await rm(scratch, { recursive: true, force: true });
  }
}
