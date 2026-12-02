#!/usr/bin/env bash
# Run with the local plugin installed in a signed-in agy profile.
set -euo pipefail

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
mkdir "$scratch/work"
cd "$scratch/work"
echo 'CACHE_SEGMENTS=17' > settings.ini
echo 'Cache segments: 8' > CACHE.md
model_args=()
if [[ -n ${OMO_AGY_TEST_MODEL:-} ]]; then
  model_args=(--model "$OMO_AGY_TEST_MODEL")
fi
agy --agent omo-lead "${model_args[@]}" --mode accept-edits --print-timeout 180s --output-format stream-json \
  -p 'ulw: Use native file tools and subagents, without shell commands. Ask explore to read settings.ini. Correct the number in CACHE.md to match it and preserve the one-line format. Have omo-native-code-reviewer inspect both files and wait for the report.' > "$scratch/trace.jsonl"

jq -es 'last | .event == "result" and .result.status == "SUCCESS" and
  ((.result.denied_actions // []) | length == 0)' "$scratch/trace.jsonl" >/dev/null || {
  jq -c 'select(.event == "result") | .result | {status, error, denied_actions}' "$scratch/trace.jsonl" >&2
  exit 1
}
cmp CACHE.md <(echo 'Cache segments: 17')
cmp settings.ini <(echo 'CACHE_SEGMENTS=17')
jq -es '
  any(.[]; .event == "result" and .result.status == "SUCCESS" and
    ((.result.response // "") | contains("17"))) and
  ([.[] | .step_update? | select(.state == "DONE") |
    .subagent_info.subagents[]?.type_name] | unique |
    contains(["explore", "omo-native-code-reviewer"]))
' "$scratch/trace.jsonl" >/dev/null
echo 'PASS: lead invoked both named subagents and the resulting files match the fixture.'
