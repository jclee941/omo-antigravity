# Packaged JavaScript diagnostics

Identify which build pipeline produced the artifact (for example Electron, Node single-executable applications or Bun compilation), its build ID and the entry script embedded by that configuration. Start with the matching source revision, source maps and unminified development build. Reproduce with the same runtime and working directory. Compare the source run with the packaged entry point.

For path-dependent failures, record the entrypoint, current directory, resource path, executable path and resolved asset path without dumping environment variables. For timing and shutdown issues, observe the last completed event. Inspect source-map mappings before attributing a bundled line number to a source function. Verify the fix using a freshly built artifact and the original startup command.

Adapted for Antigravity from the OmO debugging guide.
