import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const pluginRoot = fileURLToPath(new URL("..", import.meta.url));
const hookPath = path.join(pluginRoot, "hooks", "ultrawork.mjs");
const marker = "OMO_ULTRAWORK_HOOK_MARKER_V1";

test("injects the bundled skill for an explicit first invocation", () => {
  const result = runHook({ invocationNum: 0, lastUserInput: "/ulw: inspect this bug" });
  const output = JSON.parse(result.stdout);
  const message = output.injectSteps[0].systemMessage.systemMessage;

  assert.match(message, new RegExp(marker));
  assert.ok(message.includes(readFileSync(path.join(pluginRoot, "skills/ultrawork/SKILL.md"), "utf8")));
});

test("does not inject for ordinary mentions, non-text fields, or later invocations", () => {
  for (const input of [
    { invocationNum: 0, lastUserInput: "What does ultrawork mean?" },
    { invocationNum: 0, lastUserInput: { text: "ulw: change the code" } },
    { invocationNum: 0, promptText: "ulw: change the code" },
    { invocationNum: 1, lastUserInput: "ulw: change the code" },
  ]) {
    assert.deepEqual(JSON.parse(runHook(input).stdout), {});
  }
});

test("deduplicates a reset invocationNum within the same user turn", () => {
  withTranscript(
    [
      { type: "USER_INPUT", step_index: 0, content: "ulw: inspect this bug" },
      { type: "SYSTEM_MESSAGE", step_index: 1, content: "Injected " + marker },
      { type: "GENERIC", step_index: 13, content: "tool result" },
      { type: "SYSTEM_MESSAGE", step_index: 14, content: "another hook cycle" },
      "{partial trailing row",
    ].map((row) => (typeof row === "string" ? row : JSON.stringify(row))).join("\r\n"),
    (transcriptPath) => {
      const output = runHook({
        invocationNum: 0,
        lastUserInput: "ulw: inspect this bug",
        transcriptPath,
      });
      assert.deepEqual(JSON.parse(output.stdout), {});
    },
  );
});

test("allows the same trigger again after a new user input", () => {
  withTranscript(
    [
      { type: "USER_INPUT", step_index: 0, content: "ulw: inspect this bug" },
      { type: "SYSTEM_MESSAGE", step_index: 1, content: "Injected " + marker },
      { type: "USER_INPUT", step_index: 15, content: "ulw: inspect this bug" },
    ].map((row) => (typeof row === "string" ? row : JSON.stringify(row))).join("\n"),
    (transcriptPath) => {
      const output = runHook({
        invocationNum: 0,
        lastUserInput: "ulw: inspect this bug",
        transcriptPath,
      });
      assert.ok(JSON.parse(output.stdout).injectSteps.length > 0);
    },
  );
});

test("missing or malformed transcripts fail open", () => {
  for (const transcriptPath of ["/path/that/does/not/exist", ""]) {
    const output = runHook({
      invocationNum: 0,
      lastUserInput: "ultrawork: inspect this bug",
      transcriptPath,
    });
    assert.ok(JSON.parse(output.stdout).injectSteps.length > 0);
  }
});

function runHook(input) {
  const result = spawnSync(process.execPath, [hookPath], {
    cwd: pluginRoot,
    encoding: "utf8",
    input: JSON.stringify(input),
    timeout: 3000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  return result;
}

function withTranscript(contents, callback) {
  const directory = mkdtempSync(path.join(tmpdir(), "omo-ultrawork-hook-"));
  const transcriptPath = path.join(directory, "transcript.jsonl");
  try {
    writeFileSync(transcriptPath, contents);
    callback(transcriptPath);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
