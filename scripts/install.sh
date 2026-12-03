#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
package=$(mktemp -d)
trap 'rm -rf "$package"' EXIT

# A local Git checkout can contain sockets and worktree metadata that agy cannot copy.
cp -R "$root"/{plugin.json,upstream.lock.json,README.md,README.ko.md,README.ja.md,README.zh-cn.md,agents,skills,rules,runtime,mcp_config.json,hooks.json,licenses,docs} "$package/"
mkdir "$package/hooks"
cp "$root/hooks/ultrawork.mjs" "$root/hooks/lifecycle.mjs" "$package/hooks/"
agy plugin validate --strict "$package"
agy plugin install "$package"
