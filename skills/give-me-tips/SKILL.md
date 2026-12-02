---
name: give-me-tips
description: "Explain an OmO tip, capability or runtime notice from the installed Antigravity plugin, including its trigger and prerequisites."
---

# Give me tips

Modified from the Senpi-native tip explainer. Match the exact tip text or command before explaining it. Respond in the user's language. Run the local catalog helper using its installed path; an empty search lists the plugin's registered skills, agents and recognized notices.

```sh
node "$skill/scripts/tips.mjs" 'comment-checker feedback'
node "$skill/scripts/tips.mjs" '/omo:visualize'
```

Inspect the matching source path. Explain the feature's trigger, observed mechanism, result, enabling conditions and an example that fits the user's project. Check the `enabled` flag, individual hook configuration, tool availability, and opt-in variables when relevant. A registered skill can still require a dependency. For general suggestions, give two or three grounded in the current task.

The helper inventories OmO capabilities. agy's own interface tips and shortcuts belong to its active version and settings; verify them in the host's help or official CLI documentation. For a question specifically about Senpi's startup or working tips, use its installed `omo --list-tips` or `senpi --list-tips`, then check that host's tip rotation, command gating and source. Keep Senpi-only notices tied to Senpi. If the line cannot be identified, quote the missing fragment needed for a match.

[Senpi source](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/give-me-tips) · [Antigravity commands](https://antigravity.google/docs/cli/reference) · [License](../../licenses/oh-my-openagent.md)
