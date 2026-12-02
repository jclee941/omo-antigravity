---
name: doctor
description: "Diagnose the installed OmO Antigravity plugin, version drift, native host validation, and external tools required by individual workflows."
---

# Doctor

Modified from LazyCodex's installation diagnostic workflow for Antigravity. Run the bundled read-only check from any project with Node.js 22 or later. Resolve the script relative to this skill's location.

```bash
node "/absolute/path/to/doctor/scripts/doctor.mjs"
node "/absolute/path/to/doctor/scripts/doctor.mjs" --source "/path/to/omo-antigravity"
```

The JSON includes the agy version, active plugin registration and installed manifest version, the strict validator's findings and component counts, and executable paths for optional workflows. Exit 1 denotes a failed install or host check. A missing optional tool yields WARN and identifies the affected capability. The source comparison checks the local manifest's version and compares every packaged file with the checkout. A difference yields WARN with the number of differing files and example paths. Compare the listed entries against the relevant Git revision when investigating drift. Confirm each relevant language server with `/omo:lsp-setup` and an actual diagnostics request. Confirm browser connection, GitHub login and network access by exercising the selected flow when in scope.

For an authorized plugin update from a source checkout, use `bash /path/to/omo-antigravity/scripts/update.sh`. The updater reads the current branch's tracking configuration, fetches and fast-forwards a clean checkout, runs its installer, and verifies the installed registration. Diagnose missing tools against the affected workflow before recommending installation.

For original LazyCodex or Codex environments, collect the local versions and reproduce in that host. Locate the active LazyCodex marketplace installation and compare the affected component with its source at the matching revision. The [upstream doctor](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-codex/plugin/components/lcx/skills/lcx-doctor) describes the original checks. Report each failed capability, evidence, and the smallest repair. [License](../../licenses/oh-my-openagent.md)
