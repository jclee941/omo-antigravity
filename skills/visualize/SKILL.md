---
name: visualize
description: "Build a self-contained chart, diagram, table, or interactive HTML explanation and inspect it in real light and dark browser captures."
---

# Visualize

Modified from Senpi's native thread-page workflow. Choose the smallest form that explains the question. A simple mapping fits in a Markdown table. For a chart, diagram, dashboard or interaction that needs more space, produce a standalone local HTML artifact and link the file in the response. Use a host-provided HTML preview when the active Antigravity session exposes one. The Senpi desktop's `show_html_page` and `desktop_html_preview` RPCs belong to that host.

1. **Compute.** Use `/omo:data-scientist` for the source query and independent cross-check. Identify units, grain, time zone, window, denominator and missing data. Include only the actual aggregate used by the chart. Use a line for change over time, a bar for category comparisons, a table for precise lookup or a diagram for an actual dependency.
2. **Design.** Use `/omo:frontend` for hierarchy and responsive behavior. Create one self-contained HTML document, with inline styles, scripts and embedded assets. Support light/dark OS preferences with semantic CSS variables. Give the page a meaningful title. Make units, labels and values readable with scripts disabled. Use SVG with an accessible title and description for diagrams; attach a readable table or text equivalent when needed.
3. **Build.** For nonnegative category comparisons, the bundled generator accepts a JSON document with `title`, `unit`, `method` and `rows` of `{"label":"A","value":3}`. Run `node "$skill/scripts/bar-chart.mjs" figure.json output.html`. It escapes labels and source notes, handles all-zero or empty input, needs no network and writes a new file. For signed values, uncertainty, interaction or another chart type, build the appropriate HTML directly. State caveats by the figure and include a short computation/source note.
4. **Inspect.** Run `bun "$skill/../frontend/scripts/perfection/check-draft-guard.ts" output.html` when available. Open the real page via `/omo:browser` or a loopback preview of the output directory. Use `/omo:visual-qa` for light/dark, 390-pixel and desktop captures. For quantitative graphics verify the first and last labels, baseline, bar size against data-to-axis ratio, unit formatting and equal category spacing. Exercise a control through its effect on the chart. Fix clipping, stale data, browser errors or inaccessible values.
5. **Deliver.** Link the actual page or use a verified host preview capability, then state the finding and any limitation the visual cannot convey. A PDF or scientific publication figure uses the requested static/export format instead.

[Senpi source](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/visualize) · [License](../../licenses/oh-my-openagent.md)
