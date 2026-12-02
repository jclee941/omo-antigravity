# Verify the goal

## Manual-QA channels
Run each criterion's real-surface proof yourself through the channel that faithfully exercises it; capture the artifact before recording PASS.

1. For HTTP, exercise the actual endpoint with the authorized HTTP client. Capture the status, relevant headers and body.
2. For a terminal UI, drive a real pseudo-terminal and capture its rendered screen when layout, color or character widths matter. A text transcript can establish CLI text behavior.
3. For a browser UI, use the installed browser skill and capture the interaction and output image. Use an explicitly authorized signed-in browser where the flow requires one.
4. For a desktop app, use available OS automation and a screenshot of the actual window. Record the missing capability when the surface is unavailable.

Auxiliary surfaces (CLI stdout / DB state diff / parsed config dump) are first-class evidence for CLI- or data-shaped criteria; use a channel scenario when the behavior is user-facing. `--dry-run`, printing the command, "should respond", and "looks correct" never count.

For each phase, name the affected user, ask a worker to exercise the actual channel, bind each success criterion to the exact scenario and observed artifact, and challenge inapplicable cases explicitly. The coordinating lead dispatches independent units concurrently and waits for the real reports. Pass the current evidence directory with every assignment.

For final acceptance collect code review from `omo-native-code-reviewer`, a manual QA matrix from `omo-native-qa-executor`, then ask `omo-native-gate-reviewer` to inspect the artifacts and resolve the original user outcome. Each blocker names its violated criterion and evidence pointer. Repair confirmed failures and re-run the affected checks. Record receipts in the durable Antigravity workflow run before finishing.
