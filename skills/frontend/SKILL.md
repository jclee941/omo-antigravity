---
name: frontend
description: "Design, implement and verify HTML, CSS, component UI, and paginated output using the project's design system and real browser evidence."
---

# Frontend

Modified from the OmO frontend workflow for Antigravity. Work in the project's normal framework, build command and component library. Inspect the actual routes and supported states before changing a surface.

## Ground the change

Read the product brief, nearest existing screen, tokens, and DESIGN.md when one exists. For a new design, establish the audience, primary action, content hierarchy, and constraints from the brief and any user-supplied reference. For a familiar product surface (chat thread, message bubble, composer, message edit, settings list, or file picker), pick a named shipped product that has that surface even when the brief supplies no URL, record the reference product in the brief, and follow [live reference measurements](references/design/clone-from-url.md) for that surface. For a reference-based change, capture the reference and current screen at the same viewport, theme and state. Identify the layout regions and reusable typography, spacing, colors and interactions. Build them in the application.

Load the reference that covers the changed behavior before editing.

| Change | Reference |
| --- | --- |
| Shell, sidebar, aligned grid, scrolling panel, or overflow | [Layout mechanics](references/design/layout-skill.md) |
| Loading, failures, retries, selection, persistence, or a multi-step flow | [State and flow](references/perfection/state-and-flow.md) |
| Printed report, slide deck rendered from HTML, or PDF | [Paged media](references/design/print-paged-media.md) |
| Hierarchy, typography, spacing, color, surface polish | [Craft floor](references/perfection/craft-floor.md) |

## Reference catalog

- For a new visual direction choose a style from the [design router](references/design/README.md) and a project-relevant design system from the [brand index](references/design/_INDEX.md). Use the approved project brief, imagery and the project's existing conventions. For a supplied target use [image-to-code](references/design/image-to-code-skill.md) or [live reference measurements](references/design/clone-from-url.md).
- Use [design-system architecture](references/design/design-system-architecture.md) to derive reusable primitives and document tokens when needed. For a longer design engagement read the [designpowers research, execution, review and handoff lanes](references/designpowers/README.md). The vendor corpus supplies design guidance. Use Antigravity's own file tools, browser and named reviewers for execution.
- The [local UI/UX database](references/ui-ux-db/README.md) includes styles, charts, accessibility, type, color and framework data. Run `python3 -B "$skill/references/ui-ux-db/scripts/search.py" "accessible dashboard" --domain ux --json` with `skill` set to this skill's absolute directory. Add `--design-system` for a design-system suggestion. Search works offline.
- For motion use the [interaction](references/design/interaction-skill.md) or [ambience](references/design/ambience-skill.md) guide. The [component catalog](references/design/component-catalogs.md) covers other design patterns. For product promos, posters, and introductions of the user's own product, build from real app captures with copy set in HTML and generate art only for scenes with no product shot. For concepts and brand boards use the relevant [web image brief](references/design/imagegen-frontend-web.md), [mobile image brief](references/design/imagegen-frontend-mobile.md), or [brand kit](references/design/imagegen-brandkit.md) with an image tool actually available in the session.
- For React render behavior consult [React performance tooling](references/perfection/react-perf-tooling.md). Select additional dependencies and services only when the task needs them. The host's tool availability and the user's scope govern actions described in these reference documents.

## Build and verify

- Choose layout and reading order for narrow and wide widths. Reuse shared components for existing behavior. Keep meaningful content, controls, labels, and feedback in the reading order. Wire every action through its actual event and data path.
- For async UI, map each reachable state to the evidence that selects it, what the user sees and their next action. Preserve input and focus through recoverable failures. Measure long labels, empty results and the narrow viewport.
- Run the project's build and relevant tests. The bundled upstream draft guard checks changed markup/styles for decorative markup, filler copy, and accent stripes. With Bun available, run `bun "/absolute/path/to/frontend/scripts/perfection/check-draft-guard.ts" --json <changed-files...>`. Resolve the script path relative to this skill. Exit 0 means the source checks found no matches, 1 means findings, and 2 means invalid inputs. Assess each finding against the actual design.
- Run the [source and rendered-page detector](references/perfection/detect.md) with `bun "$skill/scripts/detect/cli.ts" --json --reflow http://127.0.0.1:3000/`. It uses Bun.WebView and a local browser backend for rendered checks. A readable result can contain findings and exit 1. For performance or accessibility audits run `bash "$skill/scripts/perfection/lighthouse.sh" URL NEW-OUTPUT-DIRECTORY` with the installed Lighthouse CLI, Chrome and jq. Review both JSON reports and their actual scores against the brief.
- Use `/omo:visual-qa` for fresh screenshots at phone and desktop widths, supported themes, keyboard behavior, and the changed flow. For PDF, rasterize and inspect every page. Report the exercised route, states and remaining gaps.

[Upstream skill](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/shared-skills/skills/frontend) · [Attribution](ATTRIBUTION.md) · [License](../../licenses/oh-my-openagent.md)
