# omo-antigravity

An unofficial Antigravity CLI plugin that bundles one OmO skill, `eval-integrity`. Use it to audit whether an evaluation supports its claim.

This project is not affiliated with or endorsed by the oh-my-openagent maintainers or Google.

## Try the demo

From the root of this checkout, validate and install the plugin with `agy` 1.5.20.

```bash
agy plugin validate --strict .
agy plugin install .
agy plugin list --json
```

The list should show `omo` enabled with `eval-integrity` under `skills`. In a signed-in CLI, run the following from an empty working directory.

```bash
agy -p '/skills' --output-format json
agy -p '/omo:eval-integrity We claim 94% accuracy on unseen support tickets. We tested 20 prompt variants on the same 100 labeled tickets, chose the highest-scoring variant, and reported its score on those same tickets. Audit the claim briefly.'
```

The first command should list `omo:eval-integrity`. The audit wording can vary. You can also enter the same slash command in an interactive `agy` session.

### Recorded result

With `agy` 1.5.20, strict validation found one skill. Installation in an empty profile enabled `omo`. For the model turn, the CLI used that plugin configuration and an existing Antigravity sign-in. In an empty working directory, `/skills` listed `omo:eval-integrity` and the audit finished with `status=SUCCESS` in one turn. Two excerpts from its response follow.

> **Verdict: FAIL**

> Freeze the single chosen prompt (and model/config), then evaluate it once on a separate, untouched held-out set of labeled tickets that had zero role in prompt drafting or variant selection.

## Skill source

The bundled Markdown is an unmodified copy of [OmO's eval-integrity skill at `8c9e1a9`](https://github.com/code-yeongyu/oh-my-openagent/blob/8c9e1a991b3603dca14dd1a8dd6ebcaeff2cd26f/packages/shared-skills/skills/eval-integrity/SKILL.md). The [upstream license](licenses/oh-my-openagent.md) accompanies the skill.
