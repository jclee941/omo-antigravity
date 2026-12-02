# Local browser from the Antigravity terminal

Use the repository's existing browser test runner when a scenario already exists. This example uses the separately installed `agent-browser` CLI (tested with 0.43.0) and Chromium. A private session name keeps concurrent runs independent. Set `AGENT_BROWSER_EXECUTABLE_PATH` to an installed Chrome executable if the runner needs a browser. The browser and CLI are external prerequisites.

```bash
(
  set -e
  export AGENT_BROWSER_SESSION="omo-qa-$$"
  trap 'agent-browser close >/dev/null' EXIT
  agent-browser open http://127.0.0.1:3000/
  agent-browser snapshot -i
  # Example for a fixture exposing a checkbox named "Reviewed".
  agent-browser find role checkbox check --name Reviewed
  agent-browser wait --text 'Review complete'
  agent-browser get text '[role="status"]'
  agent-browser screenshot /tmp/omo-review.png
)
```

Replace the URL, accessible name, expected result and destination with values from the task. When a locator matches several controls, choose a reference from the snapshot and repeat the snapshot after a DOM change. For viewport/theme captures see the sibling visual-qa skill. If the user needs an authenticated session, request the native browser handoff. A new local session starts without their login.

Check available commands against the installed CLI with `agent-browser --help` and `agent-browser find --help`. [agent-browser](https://agent-browser.dev)
