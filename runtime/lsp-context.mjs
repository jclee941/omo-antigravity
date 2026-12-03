import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

function resolveUserConfigPath(root) {
  const candidates = [
    join(root, '.gemini', 'config', 'lsp-client.json'),
    join(root, '.omo', 'lsp-client.json'),
    join(root, '.codex', 'lsp-client.json'),
  ];
  return candidates.find(existsSync) ?? candidates[0];
}

function canonicalizeExistingOrNearestAncestor(path) {
  let current = resolve(path);
  const suffix = [];
  while (true) {
    try {
      const existing = realpathSync(current);
      return suffix.length === 0 ? existing : join(existing, ...suffix);
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') throw error;
      const parent = dirname(current);
      if (parent === current) throw error;
      suffix.unshift(basename(current));
      current = parent;
    }
  }
}

function isPathInside(parent, child) {
  const rel = relative(parent, resolve(child));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function isSafeProjectFallback(cwd, candidate) {
  try {
    const canonicalRoot = realpathSync(resolve(cwd));
    const canonicalCandidate = canonicalizeExistingOrNearestAncestor(candidate);
    return isPathInside(canonicalRoot, canonicalCandidate);
  } catch {
    return false;
  }
}

export function contextFor(cwd, homeRoot = homedir()) {
  const home = join(homeRoot, '.gemini', 'config');
  const projectConfigPaths = [join(cwd, '.omo', 'lsp-client.json')];
  const codexFallback = join(cwd, '.codex', 'lsp-client.json');
  if (isSafeProjectFallback(cwd, codexFallback)) {
    projectConfigPaths.push(codexFallback);
  }
  return {
    cwd,
    projectConfigPaths,
    userConfigPath: resolveUserConfigPath(homeRoot),
    installDecisionsPath: join(home, 'lsp-install-decisions.json'),
    capabilities: { installDecisionTool: true },
  };
}
