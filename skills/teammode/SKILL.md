---
name: teammode
description: Coordinate named native Antigravity subagents with a durable project roster, ownership scopes, handoff prompts and reported outcomes.
---

# Coordinate a team

The current session leads. Inspect the host's available subagent and messaging tools first. Delegate with Antigravity's `invoke_subagent` and use the current session's message channel for updates. If delegation is unavailable, report that limitation and offer or use a local execution path within the user's scope. A roster entry alone is a planned assignment.

Resolve `scripts/team.mjs` relative to this installed skill. Run it from the root of the target project:

```sh
node "$TEAM" init <team-id> "<objective>"
node "$TEAM" add <team-id> <member-id> "<owned scope and paths>" "<deliverable and verification>"
node "$TEAM" prompt <team-id> <member-id>
```

Assign at least two concrete slices when forming a team. Give the rendered prompt to the appropriate installed role, with all required paths, expected evidence, dependencies and context. Use `explore` for discovery, `omo-worker` for implementation and `omo-native-code-reviewer` for independent inspection. Delegate only disjoint edits to a shared workspace. For overlapping changes, serialize them or create isolated Git worktrees, include verified absolute paths in the member scope, and integrate and verify one owner at a time.

Use `bind <team-id> <member-id> <conversation-id>` with the actual conversation ID returned by Antigravity. Use `report <team-id> <member-id> "<evidence>"` when a bound delegate returns, `block … "<gap>"` when it cannot progress and `cancel … "<reason>"` after confirming an assignment will no longer run. A blocked member may be rebound after recovery. Collect the terminal report or evidence before marking delivery. Relay discoveries that affect other members and verify the integrated result. A new session reads `list`, `status <team-id>` and `prompt` to reconstruct the work; reconnect only to a conversation the host actually makes available.

All commands use `node "$TEAM"` as the prefix. `.omo/teams/<team-id>/` records the roster and timestamped events. `archive <team-id>` refuses unfinished members. Archive after collecting outcomes; this closes the local team record. The host owns subagent lifetime. Use `delete <team-id>` only when the user requests removal and the team has been archived. Preserve requested delivery artifacts outside the team directory first.
