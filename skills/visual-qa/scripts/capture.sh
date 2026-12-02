#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 3 || -z $2 ]]; then
  echo "Usage: capture.sh URL READY-SELECTOR NEW-OUTPUT-DIRECTORY" >&2
  exit 2
fi
url=$1
ready_selector=$2
output=$3
umask 077
mkdir -- "$output"

export AGENT_BROWSER_SESSION="omo-capture-$$-$RANDOM"
trap 'agent-browser close >/dev/null' EXIT
agent-browser open "$url" >/dev/null
for width in 390 1440; do
  height=900
  if [[ $width == 390 ]]; then height=844; fi
  agent-browser set viewport "$width" "$height" >/dev/null
  for theme in light dark; do
    prefix="$output/$width-$theme"
    agent-browser set media "$theme" >/dev/null
    agent-browser wait "$ready_selector" >/dev/null
    agent-browser eval 'document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))' >/dev/null
    agent-browser --json eval '({
      url: location.href, title: document.title, width: innerWidth, height: innerHeight,
      dark: matchMedia("(prefers-color-scheme: dark)").matches,
      documentWidth: document.documentElement.scrollWidth,
      overflow: document.documentElement.scrollWidth > innerWidth
    })' | jq -e '.data.result' > "$prefix.json"
    jq -e --argjson width "$width" --argjson height "$height" --arg theme "$theme" \
      '.width == $width and .height == $height and .dark == ($theme == "dark")' "$prefix.json" >/dev/null
    agent-browser snapshot > "$prefix.txt"
    agent-browser screenshot "$prefix.png" >/dev/null
    echo "$prefix.png"
  done
done
