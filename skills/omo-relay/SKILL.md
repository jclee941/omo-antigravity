---
name: omo-relay
description: "Read several local Antigravity conversation transcripts with per-target outcomes, or use OmO's original fleet and thread helpers when a compatible native relay is available."
---

# OmO relay

Identify the requested devices, threads and operation. For recorded sessions on this machine, use the [coding-agent-sessions skill](../coding-agent-sessions/SKILL.md) to get the agy conversation IDs. To read the last 8 KiB of each specified transcript, replace `<skill-dir>` with the absolute directory containing this loaded SKILL.md. Execute one direct command:

```sh
bun "<skill-dir>/scripts/local-reads.ts" FIRST_ID SECOND_ID
```

Read the JSON outcomes in input order. Each successful item includes the actual session ID, path, byte range and events. A missing or unreadable session has its own error. Other targets still complete, and the command exits nonzero when any failed. These reads access the local agy catalog and do not resume conversations.

**Live delivery and remote machines.** For an active subagent owned by this Antigravity session, use the session's available subagent messaging interface and the conversation ID the host returned. Confirm the destination and the requested message before an authorized send. Preserve any acknowledgment, distinguish an ambiguous delivery from a rejection, and inspect the receiving thread before considering a retry.

The original Senpi SDK in `scripts/sdk/index.ts` exposes typed machine and thread batch operations, including ordered fulfilled, rejected and skipped results. In a Senpi environment with its actual fleet client and thread tools, use the original guides for [machines](references/machines.md), [threads](references/threads.md), [parallel batches](references/parallel.md) and [errors](references/errors.md). Their tool names, environment variables, remote file operations and remote thread controls belong to Senpi. This plugin does not register a fleet transport or give an agy account OmO device discovery, cross-device access, or arbitrary conversation delivery. When the required transport is absent, report the unavailable capability and the targets still outstanding.

Adapted from the pinned OmO Senpi `omo-relay` skill. Its SDK and native reference guides are preserved alongside the read-only agy adapter.

[Canonical Senpi sources](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/omo-relay) · [Upstream license](../../licenses/oh-my-openagent.md)

[Original Senpi entry point](references/senpi-workflow.md)
