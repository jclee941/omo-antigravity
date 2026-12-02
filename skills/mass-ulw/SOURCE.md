# Upstream sources

The `references` directory contains the authored Senpi planning and saved-library guides. The local Node driver and library adapter are Antigravity modifications. The pure graph compiler is a bundle of Senpi source compiled with Bun 1.4.4 from the pinned checkout using the command below. The installed bundle needs Node only.

```sh
bun build packages/senpi-task/src/dag/graph.ts --target=node --format=esm --outfile=compiler.mjs
```

[Senpi mass-ulw](https://github.com/code-yeongyu/oh-my-openagent/tree/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/skills/mass-ulw) · [Dependency compiler](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/senpi-task/src/dag/graph.ts) · [Saved-library loader](https://github.com/code-yeongyu/oh-my-openagent/blob/ffaca0ec04b8c18cd0f36cc1a32965250122a5df/packages/omo-senpi/plugin/runtime/dag/library.js) · [Upstream license](../../licenses/oh-my-openagent.md)
