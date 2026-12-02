import {homedir} from 'node:os';
import {join} from 'node:path';
export function contextFor(cwd) {
  const home = join(homedir(),'.gemini','config');
  return {cwd, projectConfigPaths:[join(cwd,'.omo','lsp-client.json')], userConfigPath:join(home,'lsp-client.json'),
    installDecisionsPath:join(home,'lsp-install-decisions.json'), capabilities:{installDecisionTool:true}};
}
