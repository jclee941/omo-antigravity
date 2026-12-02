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

# The doctor compares every packaged file with the checkout, so one changed file is reported.
doctor_content() {
  env -i HOME="$scratch/home" PATH="$PATH" node "$installed/skills/doctor/scripts/doctor.mjs" --source "$root" |
    jq -c '.checks[] | select(.check == "checkout content") | {status, examples: .detail.examples}'
}
[[ $(doctor_content) == '{"status":"PASS","examples":[]}' ]]
echo >> "$installed/agents/omo-lead.md"
[[ $(doctor_content) == '{"status":"WARN","examples":["agents/omo-lead.md"]}' ]]
cp "$root/agents/omo-lead.md" "$installed/agents/omo-lead.md"

# agy can notify a stdio server of workspace roots before initializing it.
jq -nc '{jsonrpc:"2.0",method:"notifications/roots/list_changed"},
  {jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-03-26",
    capabilities:{},clientInfo:{name:"smoke-test",version:"1"}}},
  {jsonrpc:"2.0",method:"notifications/initialized"},
  {jsonrpc:"2.0",method:"tools/call",params:{name:"status",arguments:{}}},
  {jsonrpc:"2.0",id:2,method:"tools/list"}' > "$scratch/mcp-input.jsonl"
for server in "$installed/runtime/lsp/cli.js" "$installed/runtime/git-bash/cli.mjs"; do
  timeout -k 1s 10s env -i HOME="$scratch/home" PATH="$PATH" OMO_LSP_DAEMON_DIR="$scratch/lsp" \
    node "$server" mcp < "$scratch/mcp-input.jsonl" | jq -es '
    map(.id) == [1, 2] and (.[0].result.serverInfo.name | length > 0) and
    (.[1].result.tools | length > 0)' >/dev/null
  if [[ "$server" == "$installed/runtime/lsp/cli.js" ]]; then
    (
      coproc LSP_MCP {
        exec timeout -k 1s 10s env -i HOME="$scratch/home" PATH="$PATH" OMO_LSP_DAEMON_DIR="$scratch/lsp" \
          node "$server" mcp
      }
      mcp_pid=$LSP_MCP_PID in_fd=${LSP_MCP[1]} out_fd=${LSP_MCP[0]}
      trap 'exec {in_fd}>&-; wait "$mcp_pid" || :' EXIT
      jq -c 'select(.id == 1)' "$scratch/mcp-input.jsonl" >&"$in_fd"
      IFS= read -r -t 2 response <&"$out_fd"
      jq -e '.id == 1 and .result.serverInfo.name == "lsp"' <<< "$response" >/dev/null

      deadline=$((SECONDS + 3))
      shopt -s nullglob
      while :; do
        pid_files=("$scratch/lsp"/v*/daemon.pid)
        if ((${#pid_files[@]} == 1)) && IFS= read -r daemon_pid < "${pid_files[0]}"; then
          break
        fi
        if ((SECONDS >= deadline)); then
          echo "LSP MCP did not start a daemon after initialize" >&2
          exit 1
        fi
        sleep 0.05
      done
      [[ "$daemon_pid" =~ ^[1-9][0-9]*$ ]]
      kill -0 "$daemon_pid"
      exec {in_fd}>&-
      trap - EXIT
      wait "$mcp_pid"
      timeout -k 1s 5s tail --pid="$daemon_pid" -f /dev/null
    )
  fi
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
