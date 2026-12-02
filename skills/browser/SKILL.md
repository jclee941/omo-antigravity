---
name: browser
description: "Operate a real browser in Antigravity to inspect rendered pages, exercise user flows, capture screenshots, and verify the result of an interaction."
---

# Browser

Modified from the OmO browser workflow for Antigravity. Use a browser when the task depends on rendered state, interaction or a signed-in session. For a public feed, raw document or historical snapshot, use `/omo:ultimate-browsing`.

## Choose the session

For the user's signed-in page, delegate to Antigravity's built-in `browser` subagent. Give it the URL, necessary actions, the condition that proves success, and which evidence to return. Users can invoke the same agent directly with the host's `/browser` command. In the CLI this requires local Chrome 144+ with remote debugging enabled and the user's approval of Chrome's connection prompt. Leave sign-in and identity checks to the user in the visible browser. Resume at the last verified page state after the handoff. [Antigravity browser setup](https://antigravity.google/docs/browser)

For an unauthenticated local app or public page, the same subagent works. A task-owned session with a local browser runner also works for reproducible QA. An existing project Playwright suite takes the project through its normal entry point. The [shell recipe](references/local-browser.md) uses an installed `agent-browser` CLI in a fresh session. Which browser ran belongs in the report.

Read the [interaction and trace recipes](references/interaction-and-traces.md) for frames, tabs, forms, downloads, console evidence and motion.

## Drive the task

1. Identify the current page by its title, URL and an expected accessible name or visible string. Use the accessibility snapshot to locate interactive elements. Inspect a screenshot when layout matters.
2. Act on a named control or an element reference from the current snapshot. Re-read the snapshot after navigation, a modal opening, or a rerender. Wait for a meaningful, user-visible state such as a populated list, an enabled button, or a saved row.
3. For a state-changing action, follow the user's authorization and verify the actual result. After an ambiguous timeout, inspect the result before repeating the action. For a state expected to persist, re-open the view or reload it.
4. Return the final URL, observed result, and relevant screenshot path or accessible text. Report partial evidence when the required session, permission, or final state is unavailable. Close only tabs or sessions created for the task.

[Upstream skill](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills/browser) · [License](../../licenses/oh-my-openagent.md)
