---
name: visual-qa
description: "Verify rendered web, terminal, and paginated interfaces with reproducible captures, interaction evidence, and an itemized verdict."
---

# Visual QA

Modified from OmO's visual review procedure for Antigravity. Start with the requested outcomes, actual changed routes and states, and the reference or previous build when one exists. Open the [review checklist](references/checklist.md) before judging the result. Apply its platform and design assumptions against the product's own documented rules.

Read the [capture and comparison procedure](references/capture-evidence.md) for emulated devices, motion, scoped terminal panes, and page-by-page evidence.

## Capture the current build

- **Web** — Start the app normally. Give Antigravity's built-in `browser` subagent the URL, a unique success condition and the affected controls. Capture the actual page at phone and desktop widths in the supported themes, plus each changed component at its narrowest supported container width (record the container width in CSS pixels; for text-bearing components, capture with the longest realistic Korean string in the changed field). Include the focus state and the changed interaction. Trigger the application's own theme control when it overrides the OS setting. For images delivered to people (chat, Slack, Notion, or reports), render at `deviceScaleFactor: 2` with the same CSS viewport and verify the PNG is twice the CSS width and height (never upscale a 1× frame); keep device-emulation and reference-diff frames at their specified density. For a public or local fixture, the shell helper below records four screenshot, accessibility-tree, and viewport-metric sets.
- **Terminal** — Exercise the real entry point in a PTY at its supported sizes. Record the visible frame and terminal column count, including wide characters where applicable. Check selection, errors, focus and resized output. Inspect background block fills in true-color PNGs separately from text contrast and flag broad high-chroma fills that draw attention away from the active row or status (a small saturated state accent is not the same defect). The helper below checks an actual exported text frame for overflow, alignment and ANSI sequences.
- **PDF or print** — Generate the final PDF using its normal export path, render every page (for example `pdftoppm -png -r 150 report.pdf /tmp/page`), and inspect margins, page breaks, table/figure continuity, repeated headers and clipping page by page.
- **Existing or reference-based UI** — Capture the same URL, state, viewport, theme, density and font readiness on each side. Inspect the images side by side and use the PNG comparison below to locate changes. Different dimensions, a loading shell or inconsistent state invalidate a pixel comparison.
- **Changed behavior** — Read [behaviour evidence](references/behaviour-evidence.md). Trigger loading, failure, retry, persistence, target switches and duplicate actions where the change can affect them. Inspect the sequence and resulting application state. Check a reduced-motion setting when motion changes.

Resolve script paths relative to this installed skill. The capture helper requires Bash, jq, `agent-browser` and an installed Chromium browser. Pass a CSS selector that becomes visible when the real page is ready and a new output directory. Supply `AGENT_BROWSER_EXECUTABLE_PATH` if the runner needs an explicit installed Chrome path.

```bash
bash "/absolute/path/to/visual-qa/scripts/capture.sh" http://127.0.0.1:3000/ '[data-ready="true"]' /tmp/qa-first
node "/absolute/path/to/visual-qa/scripts/visual-qa.mjs" image-diff /tmp/ref.png /tmp/actual.png
node "/absolute/path/to/visual-qa/scripts/visual-qa.mjs" tui-check /tmp/frame.txt --cols 80
```

For touch and high-DPI responsive work, run the optional project Playwright capture from a directory with Playwright, @playwright/test or playwright-core installed. Set `CHROME_PATH` for a system Chrome. It records touch support, actual pixel ratio, reduced-motion preference, theme, and both scroll edges. Use `wide` for 1920×1080 or a named Playwright device for mobile Chromium emulation.

```bash
node "$skill/scripts/capture-device.mjs" http://127.0.0.1:3000/ main 'iPhone 14' /tmp/qa-mobile
```

The PNG and terminal tools produce JSON measurements. Inspect the JSON even if the command succeeds. Inspect the images themselves before judging appearance. If only the measurements are accessible to the reviewer, mark visual appearance unverified.

To exercise the four visual skills together against the bundled loopback fixture, run `node "/absolute/path/to/visual-qa/scripts/verify-local.mjs"`. It requires Node, Bun with WebView support, Python 3, Bash, curl, jq, agent-browser and Chromium. It prints the evidence directory and retains the captures for inspection.

## Review and report

Using Antigravity's `invoke_subagent` when available, ask independent read-only reviewers to examine (1) interactions, state, accessibility and platform behavior, and (2) layout, reference fidelity, typography, and CJK line breaks where relevant. Give each the brief and exact paths to fresh evidence. Record whether the review was independent or performed by the implementing agent. If a reviewer cannot view a capture, record that gap.

Give each applicable checklist item PASS, FAIL, UNVERIFIED or N/A with the named capture or observation. Use FAIL for an observed mismatch and UNVERIFIED for a required state or comparison that could not be exercised. Summarize the verdict as GOOD, NEEDS WORK or NEEDS HUMAN REVIEW. For each defect identify the route, state, expected and observed behavior, and evidence. Fix in-scope defects and recapture the affected surface before upgrading the verdict.

[Upstream skill and utilities](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills/visual-qa) · [Craft-floor attribution](../frontend/UPSTREAM-NOTICES.md) · [OmO license](../../licenses/oh-my-openagent.md)
