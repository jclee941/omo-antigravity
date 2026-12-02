#!/usr/bin/env bash
set -euo pipefail

if [[ $# -gt 1 ]]; then
  echo "Usage: update.sh [path-to-omo-antigravity-checkout]" >&2
  exit 2
fi
script_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
root=$(git -C "${1:-$script_root}" rev-parse --show-toplevel)
cd "$root"
for command in agy jq; do
  command -v "$command" >/dev/null || { echo "Missing required command: $command" >&2; exit 1; }
done
jq -e '.name == "omo" and (.version | type) == "string"' plugin.json >/dev/null

require_clean() {
  local changes
  changes=$(git status --porcelain=v1 --untracked-files=normal)
  if [[ -n $changes ]]; then
    echo "Update stopped: the checkout contains local changes." >&2
    return 1
  fi
}
require_clean
branch=$(git symbolic-ref --short -q HEAD) || { echo "Update requires a checked-out branch." >&2; exit 1; }
remote=$(git config --get "branch.$branch.remote") || { echo "$branch has no tracking remote." >&2; exit 1; }
ref=$(git config --get "branch.$branch.merge") || { echo "$branch has no tracking branch." >&2; exit 1; }
before=$(git rev-parse HEAD)
previous_enabled=$(agy plugin list --json | jq -er '
  map(select(.name == "omo")) | if length == 0 then "new" elif length == 1 then .[0].enabled | tostring
  else error("Multiple registrations named omo") end')

git fetch --no-tags -- "$remote" "$ref"
target=$(git rev-parse --verify 'FETCH_HEAD^{commit}')
git merge-base --is-ancestor "$before" "$target" || {
  echo "Update stopped: the local branch cannot fast-forward to the fetched revision." >&2
  exit 1
}
require_clean
if [[ $(git symbolic-ref --short -q HEAD) != "$branch" || $(git rev-parse HEAD) != "$before" ]]; then
  echo "Update stopped: the checked-out branch or revision changed during the fetch." >&2
  exit 1
fi
git merge --ff-only --no-edit --no-overwrite-ignore "$target"
bash "$root/scripts/install.sh"
registered=$(agy plugin list --json | jq -ce --slurpfile manifest "$root/plugin.json" --arg enabled "$previous_enabled" '
  map(select(.name == "omo")) | select(length == 1) | .[0] |
  select(.version == $manifest[0].version and ($enabled == "new" or (.enabled | tostring) == $enabled))')
installed=$(jq -er '.path' <<< "$registered")
cmp "$root/plugin.json" "$installed/plugin.json"
jq -n --arg revision "$target" --argjson plugin "$registered" \
  '{revision: $revision, version: $plugin.version, enabled: $plugin.enabled, installedPath: $plugin.path}'
