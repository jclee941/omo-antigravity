# Antigravity command hooks

## Host contract

Each process reads one JSON event from stdin through EOF. Reserve stdout for one JSON reply.
Both handlers emit model context as `injectSteps[].systemMessage.systemMessage`.
[lifecycle.mjs](lifecycle.mjs) sends errors to stderr and returns `{}` on failure.
It requires `PLUGIN_DATA`, an absolute event `cwd` and a string `conversationId`.
Resolve workspace paths from that event and bundled helpers relative to the hook module.

## PreInvocation keyword handling

[ultrawork.mjs](ultrawork.mjs) has a two-second timeout in [hooks.json](../hooks.json).
Check `invocationNum === 0`, classify `lastUserInput`, and check `isUltraworkEnabled(loadOmoConfig(cwd))` from [omo-config.mjs](../runtime/omo-config.mjs) before reading the skill.
Keep host-specific mention masking (English and Korean informational questions/negations) and `mass-ulw`/`mulw` alias normalization here. The [Senpi classifier](../runtime/senpi/classify-input.mjs) decides whether the remaining text requests ultrawork.
A reset invocation number can repeat within a turn. Scan the last 256 KiB of the transcript for the injected marker after the latest `USER_INPUT`.
Missing or malformed transcript data permits an otherwise eligible request to proceed.

## Workspace callback order

- `SessionStart` injects applicable project instructions immediately. Subagents receive handoff guidance. Metrics (when `OMO_AGY_LOCAL_METRICS=1` and not disabled via `omo.jsonc` `telemetry.enabled: false`), stale-state cleanup, update checks, unfinished-run reminders, and untracked upstream `.omo/boulder.json` work reminders belong to the lead.
- `PostToolUse` returns `{}`. Successful file reads and edits queue matched rules and nested guides. For each file, queue ancestor guides from outermost to innermost.
- Direct writes and edits (including `edit_file` `Edits` arrays sent as `MultiEdit`) also run the comment checker. LSP rename receipts can identify up to five distinct absolute file paths. Format and rename can fall back to the argument path when the host omits the result.
- Diagnostics run concurrently for edited files with a shared timeout of up to six seconds within the 10.5-second batch budget. The host timeout is twelve seconds.
- `PreInvocation` drains every queued guide reference and up to six ordinary feedback notes for that conversation. Scope notes under `PLUGIN_DATA/feedback/<sha256(conversationId)>`. Publish entries by atomic rename. One drain per conversation owns the stdout transfer. Keep its entries pending until the complete reply has been written to stdout, then save guide versions and remove those entries. Linux owners record the boot ID and process start time to detect PID reuse. A later invocation can take over a dead drainer and recover legacy PID-suffixed claims. Where process identity is unavailable or the claim contains only a PID, an existing process with that PID retains ownership.
- Read each guide at delivery time. Send its complete text in ordered chunks and compare its digest to the last version delivered at that path in this conversation. A return to an earlier version must be emitted again. The host does not acknowledge consumption. Interruption after a complete write can repeat feedback.
- `Stop` can continue an explicitly named, actionable `ulw-loop` or `ulw-execute` run on the first fully idle `NO_TOOL_CALL` stop with no active continuation.

## Regression checks

Run these process-level fixtures from the repository root.

- `node --test hooks/ultrawork.test.mjs` exercises [trigger and transcript cases](ultrawork.test.mjs), including `omo.jsonc` gating and a new user turn after a prior injection.
- `node --test hooks/lifecycle.test.mjs` exercises [callback sequences](lifecycle.test.mjs) against a temporary workspace and data directory, including `MultiEdit` comment checking, Boulder reminders and LSP socket fallback. Install `clangd` to exercise the edit diagnostic case.
- `node --test scripts/upstream-integration.test.mjs` exercises cross-component upstream `omo.jsonc`, `boulder.json`, LSP fallback and T3 session integration.
