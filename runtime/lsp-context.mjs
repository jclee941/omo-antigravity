import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

function resolveUserConfigPath(root) {
  const candidates = [
    join(root, '.gemini', 'config', 'lsp-client.json'),
    join(root, '.omo', 'lsp-client.json'),
    join(root, '.codex', 'lsp-client.json'),
  ];
  return candidates.find(existsSync) ?? candidates[0];
}

export function contextFor(cwd, homeRoot = homedir()) {
  const home = join(homeRoot, '.gemini', 'config');
  return {
    cwd,
    projectConfigPaths: [join(cwd, '.omo', 'lsp-client.json'), join(cwd, '.codex', 'lsp-client.json')],
    userConfigPath: resolveUserConfigPath(homeRoot),
    installDecisionsPath: join(home, 'lsp-install-decisions.json'),
    capabilities: { installDecisionTool: true },
  };
}
