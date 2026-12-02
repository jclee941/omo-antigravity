# Runtime provenance

The LSP daemon, its client, the Git Bash MCP executable and the rules CLI are unmodified JavaScript bundles from [lazycodex-ai 5.1.90](https://www.npmjs.com/package/lazycodex-ai/v/5.1.90). The npm tarball has SHA-512 integrity `sha512-93y0H3iPqaYte3SxoNtOKPP6SdI8/JiSuvfjm/GzGR4JadXh6489Ymt2BnpHdjoJ1JLnP2sUl4ZvtY6tmC5BxA==`. The LSP bundle retains its adjacent ESM package manifest because its daemon resolves its own version and entrypoint. The Git Bash and rules entrypoints use the .mjs extension in this package.

The original paths within the tarball are `packages/lsp-daemon/dist`, `packages/git-bash-mcp/dist/cli.js`, and `packages/omo-codex/plugin/components/rules/dist/cli.js`. Component notices accompany the bundles. Additional notices and the upstream license are under `licenses/`.
