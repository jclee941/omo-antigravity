# Debug Adapter Protocol terminal

Use `bun "<skill-dir>/references/scripts/dap.mjs"` as a long-lived process. Send one command per line and read its result before the next command. The adapter is a separate installed executable. For adapters needing arguments, make a small executable wrapper that starts that adapter with its normal stdio flags. Paths used as command arguments should be whitespace-free because this client's interactive command parser splits at whitespace.

Run `launch /absolute/adapter /absolute/program` and wait for `READY: launch`. Set a breakpoint using `break /absolute/file:line`, then `continue`. A `STOP:` line identifies the current frame. Use `stack` or `threads`, then `scopes` and `vars <reference>`. Use `eval <expression>` to inspect a local without modifying the debuggee. A variable reference is valid for the current stop. Use `next`, `stepin` or `stepout` to advance. Finish with `terminate` and `quit`. Verify success from the responses and observed values. `ERR:` responses indicate a failed command even if the client exits normally.

Adapted for Antigravity from the OmO debugging guide.
