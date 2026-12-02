---
name: init-deep
description: Build or update a hierarchy of project-specific AGENTS.md guides based on the actual repository structure, commands, ownership and conventions.
---

# Build the repository guide

Use the Senpi size-and-route, map, reduce, root verification and snapshot phases. Read [the map/reduce guide](references/map-reduce.md) for the chunk formula, scanner and reducer contracts, and root/child templates.

1. Read existing project instructions, README, package manifests, scripts, CI configuration and entry points. List tracked files and directories with Git or available search tools. Exclude dependency caches, generated outputs and vendored copies from the structural census. Honor a requested maximum depth or scope.
2. Trace entry points to important public symbols, callers and tests. Give independent discovery slices to `explore` through Antigravity's subagent tool when there is enough work. Supply paths and concrete questions, since delegates begin with fresh context. Use installed symbol tools where available and text search plus caller inspection otherwise. Record the lookup method actually used.
3. Always consider a root guide. Score candidate child directories using file count (>20, weight 3), subdirectories (>5, 2), code ratio (>70%, 2), own configuration (1), public module boundary (2), symbol density (>30, 2), exports (>10, 2), reference centrality (>20, 3). A score above 15 warrants a child guide; at 8–15, look for a distinct domain or commands. Count only observed factors. Small directories inherit their parent's guide.
4. Write the root overview, structure, where-to-look map, non-obvious conventions, commands, and costly mistakes. Verify command names against the repository, and exercise inexpensive examples. Each child guide adds only local details and inherits root guidance. Preserve accurate user-written content when refreshing. Read all existing guidance before a requested rebuild.
5. Reread the hierarchy as a new contributor. Resolve contradictory or duplicated instructions, stale paths and generic advice. Report guide paths, discovered boundaries, commands checked and any unavailable evidence.

After verification, save `.omo/init-deep.json` with the Git commit SHA, tracked file count, source line count, millisecond timestamp and local or committed mode. Respect the owner’s chosen mode. In local mode preserve existing Git exclusions and add only the managed entries for these guides and the snapshot. Exclusions cannot hide changes to a tracked guide. In committed mode deliver only the requested guides through the repository’s reviewed branch process when publication is authorized. Remove only the intermediate reports and digests created by this run.
