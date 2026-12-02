---
name: debugging
description: "Reproduce a software defect, inspect runtime state, test competing hypotheses and verify the fix through its original entry point."
---

# Debugging

Record a small reproducible input, the command, runtime version, expected behavior and observed failure. For intermittent failures, compare a single isolated case, the original suite and the same seed or order. Separate process, filesystem and port contention from application behavior.

Choose a runtime reference for the failing process: [Python](references/runtimes/python.md), [Node](references/runtimes/node.md), [Go](references/runtimes/go.md), [Rust](references/runtimes/rust.md), [native programs](references/runtimes/native-binary.md) or [packaged JavaScript](references/runtimes/bundled-js-binary.md). Run the smallest command that distinguishes two explanations. A failing assertion at the boundary, breakpoint showing the wrong value, or trace showing event order can narrow the next probe. Capture the observation before editing code.

Use the Antigravity terminal with the project's debugger. For example, `python3 -m pdb -c continue path/to/reproducer.py` stops on an unhandled exception and accepts `where`, `up` and `p expression`. When a Debug Adapter Protocol server is available, the zero-dependency Node client beside this skill can drive it:

```sh
bun "<skill-dir>/references/scripts/dap.mjs"
```

In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions. Bun or Node 24.2+ can run this client. It reads newline-delimited commands on stdin. Start with `launch /path/to/adapter /path/to/program`, then `break file:line`, `continue`, `stack` and `scopes`. Use the printed reference with `vars <ref>`. A `STOP:` event carries the observed frame. End with `terminate` and `quit`. If the adapter needs startup arguments, use its executable wrapper. The runtime-specific debugger is also available when an adapter cannot be started.

When a hypothesis fails, use its failed prediction to choose the next one. After repeated inconclusive attempts, examine ownership of the input, event order and earlier state independently. Provide a reproduction and observation to a read-only investigator if native delegation is available. Make the smallest change at the responsible boundary. Re-run the original case and the nearest competing case through their normal entry points. Remove probes and temporary files created for the investigation, and describe any remaining uncertainty.

For longer investigations, use the workflow references for [environment and journal](references/methodology/00-setup.md), [hypothesis selection](references/methodology/02-investigate.md), [flaky tests](references/methodology/03-flaky-triage.md), [independent investigation](references/methodology/04-oracle-triple.md), [user decisions](references/methodology/05-escalate.md), [cause and fix](references/methodology/06-fix.md), [real-surface checks](references/methodology/08-qa.md), [cleanup](references/methodology/09-cleanup.md) and [partial evidence](references/methodology/partial-runtime-evidence.md). The terminal and browser guides cover [DAP](references/tools/dap.md), [browser verification](references/tools/browser-qa.md), [static symbols](references/tools/ghidra.md) and [native stack frames](references/tools/pwndbg.md).

Adapted for Antigravity from the OmO shared debugging skill. The investigation roles use available native delegates or separate passes by the lead. Specialist coverage is limited to local program diagnosis. The upstream Frida process-injection and Pwntools exploit workflows are outside this port.
