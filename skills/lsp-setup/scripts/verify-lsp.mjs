#!/usr/bin/env node
// Antigravity port of the OmO diagnostic verifier, using the installed daemon client.
import { statSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { callToolViaDaemon } from "../../../runtime/lsp/client.js"

const [file, ...extra] = process.argv.slice(2)
if (!file || extra.length || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
  console.error("Usage: node verify-lsp.mjs <existing source file in the current project>")
  process.exitCode = 2
} else {
  const cwd = process.cwd()
  const config = join(homedir(), ".gemini", "config")
  process.env.OMO_LSP_DAEMON_DIR ??= process.env.PLUGIN_DATA ? join(process.env.PLUGIN_DATA, "lsp") : join(config, "omo-lsp-daemon")
  try {
    const result = await callToolViaDaemon("diagnostics", { filePath: resolve(file), severity: "all" }, {
      context: {
        cwd,
        projectConfigPaths: [join(cwd, ".omo", "lsp-client.json")],
        userConfigPath: join(config, "lsp-client.json"),
        installDecisionsPath: join(config, "lsp-install-decisions.json"),
        capabilities: { installDecisionTool: true },
      },
      signal: AbortSignal.timeout(60_000),
    })
    const details = result.details
    const text = result.content.map(part => part.text).join("\n")
    if (result.isError || details?.error || details?.mode !== "file" || !Number.isInteger(details.totalDiagnostics)) {
      console.error(`LSP verification failed for ${file}\n${text}`)
      process.exitCode = 1
    } else {
      console.log(`LSP roundtrip succeeded for ${file} (${details.totalDiagnostics} diagnostics)\n${text}`)
    }
  } catch (error) {
    console.error(`LSP verification failed for ${file}: ${error.message}`)
    process.exitCode = 1
  }
}
