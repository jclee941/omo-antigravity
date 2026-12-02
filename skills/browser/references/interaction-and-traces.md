# Tabs, forms, frames, and traces

With the native Antigravity browser subagent, describe the user flow and its completion signal. Ask for a fresh accessibility snapshot, relevant console errors or request status, and screenshot paths. Name the tab or URL when several are open. Use Antigravity's normal handoff for sign-in. Keep tasks requiring the user's browser there.

For an authorized development or public page in the task-owned CLI session, the following commands use an already open page. Replace the example locators with observed names or fresh element references.

| Case | Operation and check |
| --- | --- |
| Dialog or menu | Snapshot, activate the visible control, snapshot the new region, press Escape, check that focus returns to the opener. |
| Frame | Use `agent-browser frame 'iframe[title="Preview"]'`, then snapshot and interact. Return with `agent-browser frame main`. |
| Link opens a tab | Record the initial tabs with `agent-browser tab list`; after activation select the tab with the expected final URL, then verify the visible page title. |
| Form | Fill the labeled field, Tab to the next control, check a validation message and retained value, then submit only when authorized. Confirm the saved result through its own view. |
| Approved file transfer | Choose the actual file input and the explicitly authorized file. For a download, inspect the resulting file type and contents in the chosen output directory. |
| App debugging | Clear or establish a baseline of console errors and requests, perform one action, then use `agent-browser errors` and `agent-browser network requests` to identify the matching request/status. Limit retained evidence to the relevant fields. |
| Timed interaction | Run `agent-browser record start /tmp/omo-motion.webm`, exercise the transition, then `agent-browser record stop`. Compare with reduced motion enabled via `agent-browser set media light reduced-motion`. Recording requires ffmpeg. |
| Development trace | Run `agent-browser trace start`, reproduce the issue and `agent-browser trace stop /tmp/omo-trace.json`. Inspect the installed CLI help for the trace format. |

Record the event or condition that proves a request has settled. Close the test session at the end so emulated settings stay local to the task. For a download, submission or state change, report the actual result as well as the initiating action.
