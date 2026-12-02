#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
agy_bin=$(command -v agy) || { echo "agy is required" >&2; exit 1; }
command -v jq >/dev/null || { echo "jq is required" >&2; exit 1; }
command -v node >/dev/null || { echo "node is required" >&2; exit 1; }

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
mkdir -p "$scratch/home" "$scratch/work"
cd "$scratch/work"

agy_clean() {
  env -i HOME="$scratch/home" PATH="$PATH" "$agy_bin" "$@" </dev/null
}

node "$root/scripts/check-upstream.mjs"
agy_clean --version
env -i HOME="$scratch/home" PATH="$PATH" bash "$root/scripts/install.sh" </dev/null
agy_clean plugin list --json | tee "$scratch/plugins.json"
jq -e --slurpfile manifest "$root/plugin.json" --slurpfile lock "$root/upstream.lock.json" '
  map(select(.name == "omo")) | length == 1 and
  (.[0] | .enabled == true and .version == $manifest[0].version and
    (.agents | length) == 20 and
    (.agents | contains($lock[0].agents)) and
    (.skills | sort) == ((($lock[0].skills | keys) + $lock[0].hostSkills) | sort) and
    (.hooks | sort) == ["omo-ultrawork","omo-workspace"])
' "$scratch/plugins.json" >/dev/null

installed=$(jq -er '.[] | select(.name == "omo") | .path' "$scratch/plugins.json")
[[ "$installed" == "$scratch/home/"* ]]
agy_clean plugin validate --strict --json "$installed" | tee "$scratch/validate.json"
jq -e '
  .name == "omo" and .manifest == "plugin.json" and
  (.components | .agents == 20 and .skills == 35 and .hooks == 2 and .rules == 1 and .mcpServers == 4)
' "$scratch/validate.json" >/dev/null
jq -e '."omo-ultrawork" | .enabled != false and any(.PreInvocation[]?; (.command | length) > 0)' \
  "$installed/hooks.json" >/dev/null

# agy can notify a stdio server of workspace roots before initializing it.
jq -nc '{jsonrpc:"2.0",method:"notifications/roots/list_changed"},
  {jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-03-26",
    capabilities:{},clientInfo:{name:"smoke-test",version:"1"}}},
  {jsonrpc:"2.0",method:"notifications/initialized"},
  {jsonrpc:"2.0",method:"tools/call",params:{name:"status",arguments:{}}},
  {jsonrpc:"2.0",id:2,method:"tools/list"}' > "$scratch/mcp-input.jsonl"
for server in "$installed/runtime/lsp/cli.js" "$installed/runtime/git-bash/cli.mjs"; do
  env -i HOME="$scratch/home" PATH="$PATH" OMO_LSP_DAEMON_DIR="$scratch/lsp" \
    node "$server" mcp < "$scratch/mcp-input.jsonl" | jq -es '
    map(.id) == [1, 2] and (.[0].result.serverInfo.name | length > 0) and
    (.[1].result.tools | length > 0)' >/dev/null
done
handler="$installed/hooks/ultrawork.mjs"
node --check "$handler"
transcript="$scratch/turn.jsonl"
echo '{"type":"USER_INPUT","content":"ulw: inspect the fixture"}' > "$transcript"
hook_input=$(jq -cn --arg file "$transcript" '{invocationNum:0,lastUserInput:"ulw: inspect the fixture",transcriptPath:$file}')
node "$handler" <<< "$hook_input" | jq -er '.injectSteps[0].systemMessage.systemMessage | select(length > 0)' > "$scratch/instruction"
jq -cn --rawfile instruction "$scratch/instruction" '{type:"SYSTEM_MESSAGE",content:$instruction}' >> "$transcript"
node "$handler" <<< "$hook_input" | jq -e '.injectSteps == null' >/dev/null
echo '{"type":"USER_INPUT","content":"ulw: inspect again"}' >> "$transcript"
node "$handler" <<< "$hook_input" | jq -e '.injectSteps | length == 1' >/dev/null
node "$handler" <<< '{"invocationNum":0,"lastUserInput":"What is ultrawork?"}' | jq -e '.injectSteps == null' >/dev/null
agy_clean agent | tee "$scratch/agents.txt"
grep -Fxq omo-lead "$scratch/agents.txt"
echo "PASS: strict validation, isolated install, MCP handshakes, hook registration and agent discovery"
