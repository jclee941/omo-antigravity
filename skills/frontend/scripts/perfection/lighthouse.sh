#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 2 ]]; then
  echo "Usage: lighthouse.sh URL NEW-OUTPUT-DIRECTORY" >&2
  exit 2
fi
url=$1
output=$2
umask 077
mkdir -- "$output"
for mode in mobile desktop; do
  flags=()
  if [[ $mode == desktop ]]; then flags+=(--preset=desktop); fi
  lighthouse "$url" "${flags[@]}" --quiet --chrome-flags='--headless=new' --output=json \
    --output-path="$output/$mode.json"
  jq -e --arg mode "$mode" '
    select(.runtimeError == null) | {mode: $mode, url: .finalDisplayedUrl,
      scores: (.categories | map_values(.score))} | select(.scores.performance != null)' "$output/$mode.json"
done
