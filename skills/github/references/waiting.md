# Wait for checks in Antigravity

Run the bundled Bun CLI with `pr wait --repo owner/repo --number N --head-sha SHA` for the head being verified. For a workflow run use `run wait --repo owner/repo --run-id ID`. Pass `--help` for available timeout and polling options. A long wait is a terminal command that Antigravity can keep running. Observe its command status and read the final JSON.

A pass applies to the returned revision. A moved head requires fetching its current state and reevaluating it before merge. No checks, failure and timeout are distinct outcomes. Use the returned failing job ID and run logs to diagnose failures. The CLI exits 0 for a passing wait, 8 on timeout and 1 for other terminal verdicts.
