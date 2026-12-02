# Antigravity command hooks

## Host contract

Each process reads one JSON event from stdin through EOF. Reserve stdout for one JSON reply.
Both handlers emit model context as `injectSteps[].systemMessage.systemMessage`.
[lifecycle.mjs](lifecycle.mjs) sends errors to stderr and returns `{}` on failure.
It requires `PLUGIN_DATA`, an absolute event `cwd` and a string `conversationId`.
Resolve workspace paths from that event and bundled helpers relative to the hook module.

## PreInvocation keyword handling

[ultrawork.mjs](ultrawork.mjs) has a two-second timeout in [hooks.json](../hooks.json).
Check `invocationNum === 0` and classify `lastUserInput` before reading the skill.
Keep host-specific mention masking here. The [Senpi classifier](../runtime/senpi/classify-input.mjs) decides whether the remaining text requests ultrawork.
A reset invocation number can repeat within a turn. Scan the last 256 KiB of the transcript for the injected marker after the latest `USER_INPUT`.
Missing or malformed transcript data permits an otherwise eligible request to proceed.

## Workspace callback order

- `SessionStart` injects applicable project instructions immediately. Subagents receive handoff guidance. Metrics, stale-state cleanup, update checks and unfinished-run reminders belong to the lead.
- `PostToolUse` returns `{}`. Successful file reads and edits queue matched rules and nested guides. For each file, queue ancestor guides from outermost to innermost.
- Direct writes and edits also run the comment checker. LSP rename receipts can identify up to five distinct absolute file paths. Format and rename can fall back to the argument path when the host omits the result.
- Diagnostics run concurrently for edited files with a shared timeout of up to six seconds within the 10.5-second batch budget. The host timeout is twelve seconds.
- `PreInvocation` drains up to six pending notes for that conversation. Scope notes under `PLUGIN_DATA/feedback/<sha256(conversationId)>`. Publish and claim each note by atomic rename.
- Claim each guide by path and content so repeat reads stay quiet and revised instructions can be delivered.
- `Stop` can continue an explicitly named, actionable `ulw-loop` or `ulw-execute` run on the first fully idle `NO_TOOL_CALL` stop with no active continuation.

## Regression checks

Run these process-level fixtures from the repository root.

- `node --test hooks/ultrawork.test.mjs` exercises [trigger and transcript cases](ultrawork.test.mjs), including a new user turn after a prior injection.
- `node --test hooks/lifecycle.test.mjs` exercises [callback sequences](lifecycle.test.mjs) against a temporary workspace and data directory. Install clangd to exercise the edit diagnostic case.
