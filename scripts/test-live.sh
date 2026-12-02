#!/usr/bin/env bash
# Run with the local plugin installed in a signed-in agy profile.
set -euo pipefail

case ${1:-} in
  "") prompt='ulw: Use native file tools and subagents, without shell commands. Ask explore to read settings.ini. Correct the number in CACHE.md to match it and preserve the one-line format. Have omo-native-code-reviewer inspect both files, read review-token.txt and include its contents in the review. Only the reviewer should open that token file. Wait for the report and quote the returned token in your final answer.' ;;
  --direct) prompt='ulw: Update the count in CACHE.md to match settings.ini. Preserve the single line and check the result.' ;;
  *) echo 'Usage: test-live.sh [--direct]' >&2; exit 2 ;;
esac
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
mkdir "$scratch/work"
cd "$scratch/work"
echo 'CACHE_SEGMENTS=17' > settings.ini
echo 'Cache segments: 8' > CACHE.md
if [[ -z ${1:-} ]]; then
  review_token=$(node -p "require('node:crypto').randomUUID()")
  echo "$review_token" > review-token.txt
fi
model_args=()
if [[ -n ${OMO_AGY_TEST_MODEL:-} ]]; then
  model_args=(--model "$OMO_AGY_TEST_MODEL")
fi
cli_status=0
agy --agent omo-lead "${model_args[@]}" --mode accept-edits --print-timeout 300s --output-format stream-json \
  -p "$prompt" > "$scratch/trace.jsonl" || cli_status=$?

if ((cli_status != 0)) || ! jq -es '
  all(.[]; .step_update.state != "ERROR") and
  (last | .event == "result" and .result.status == "SUCCESS" and
    ((.result.denied_actions // []) | length == 0))
' "$scratch/trace.jsonl" >/dev/null; then
  jq -c 'if .step_update.state == "ERROR" then .step_update | {step_index, tool_name, error: .tool_info.error}
    elif .event == "result" then .result | {status, error, denied_actions}
    else empty end' "$scratch/trace.jsonl" >&2
  if ((cli_status != 0)); then exit "$cli_status"; fi
  exit 1
fi
cmp CACHE.md <(echo 'Cache segments: 17')
cmp settings.ini <(echo 'CACHE_SEGMENTS=17')
if [[ ${1:-} == --direct ]]; then
  jq -es 'all(.[]; .step_update.tool_name != "invoke_subagent")' "$scratch/trace.jsonl" >/dev/null
  echo 'PASS: lead corrected the fixture without delegation.'
  exit 0
fi
jq -es --arg token "$review_token" '
  (first | .conversation_id) as $lead |
  all(.[] | .step_update? | select(.conversation_id == $lead);
    .tool_name != "run_command" and
    (.tool_name != "read_file" or
      ((.tool_info.parameters.Path // "") | endswith("review-token.txt") | not))) and
  any(.[]; .event == "result" and .result.status == "SUCCESS" and
    ((.result.response // "") | contains($token))) and
  ([.[] | .step_update? | select(.state == "DONE") |
    .subagent_info.subagents[]?.type_name] | unique |
    contains(["explore", "omo-native-code-reviewer"]))
' "$scratch/trace.jsonl" >/dev/null
echo 'PASS: both named subagents were invoked, the lead returned the review token and the files match the fixture.'
