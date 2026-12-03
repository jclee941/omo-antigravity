import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const pluginRoot = fileURLToPath(new URL("..", import.meta.url));
const hookPath = path.join(pluginRoot, "hooks", "ultrawork.mjs");
const marker = "OMO_ULTRAWORK_HOOK_MARKER_V1";
const cleanHome = mkdtempSync(path.join(tmpdir(), "omo-ultrawork-home-"));
process.once("exit", () => rmSync(cleanHome, { recursive: true, force: true }));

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

test("stays quiet when the keyword is the topic of the message or is declined", () => {
  for (const lastUserInput of [
    "Explain ultrawork",
    "Tell me about ulw",
    "Is ulw enabled?",
    "Can you describe what ulw mode is",
    "the ulw-loop skill fails, why?",
    "the ulw hook injected twice, check hooks/ultrawork.mjs",
    "ulw가 뭐야?",
    "ulw 뭐임",
    "ultrawork 모드 설명해줘",
    "ulw 쓰면 뭐가 달라져?",
    "ulw 쓰지 말고 그냥 답해",
    "ulw 없이 간단히 고쳐",
    "ulw 없이도 이 버그 고쳐줘",
    "ulw 빼고요. 로그만 확인해",
    "ulw 빼고서 로그만 확인해",
    "ultrawork 모드 꺼줘. 로그만 확인해",
    "ultrawork 실행 취소해. 로그만 확인해",
    "ulw 모드를 해제해 줘",
    "ultrawork: 로그 확인해. 아니, 그 모드 취소하고 로그만 확인해",
    "ulw로 조사해. 아니, ulw 없이 그냥 답해",
    "ulw: 로그 확인해. 아니, ulw 없이도 그냥 답해",
    "ulw: 로그 확인해. 아니, 그 모드 빼고요. 로그만 확인해",
    'Explain ulw. The test says "use ulw to fix the parser".',
  ]) {
    assert.deepEqual(JSON.parse(runHook({ invocationNum: 0, lastUserInput }).stdout), {}, lastUserInput);
  }
});

test("starts when the keyword directs the work, with a distinct instruction for mass forms", () => {
  const instruction = (lastUserInput) =>
    JSON.parse(runHook({ invocationNum: 0, lastUserInput }).stdout).injectSteps?.[0].systemMessage.systemMessage ?? "";
  const plain = instruction("ulw: split this job");
  for (const lastUserInput of [
    "ULW fix the failing test",
    "fix the test. ulw",
    "ulw로 이 버그 고쳐줘",
    "이거 ulw 로 진행해",
    "ultrawork 모드 꺼줘. 아니, ulw로 진행해",
    "ultrawork 취소해. 아니, 그 모드 다시 켜줘",
    "ulw: 로그를 확인하고 실패한 배포를 취소해",
    'ulw: "그 모드 취소해" 문장을 교정해',
    "ulw: explain why the loader fails and fix it",
    "ulw 왜 빌드가 깨지는지 찾아서 고쳐줘",
    "use ulw-loop to finish the migration",
    'Use ulw to fix the parser. The failing test contains "ulw is enabled".',
    "Explain ulw, then use ulw to fix the parser.",
    "What does ulw mean? Use ulw to fix the parser.",
  ]) {
    assert.equal(instruction(lastUserInput), plain, lastUserInput);
  }
  assert.match(plain, new RegExp(marker));
  for (const lastUserInput of ["mass-ulw: split this job", "mass ulw split this job", "mulw: split this job"]) {
    assert.match(instruction(lastUserInput), new RegExp(marker), lastUserInput);
    assert.notEqual(instruction(lastUserInput), plain, lastUserInput);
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

test("respects upstream omo.jsonc keyword_detector and disabled_skills settings", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "omo-ultrawork-cfg-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const home = path.join(dir, "home");
  const cwd = path.join(dir, "project");
  mkdirSync(path.join(home, ".omo"), { recursive: true });
  mkdirSync(path.join(cwd, ".omo"), { recursive: true });

  // User disables ultrawork via JSONC with comments, URL in string, and trailing comma.
  writeFileSync(
    path.join(home, ".omo", "omo.jsonc"),
    `{
      // schema URL must survive comment stripping
      "$schema": "https://example.com/omo.schema.json",
      /* block comment */
      "keyword_detector": { "disabled_keywords": ["ultrawork"], },
    }\n`,
  );
  assert.deepEqual(
    JSON.parse(runHook({ invocationNum: 0, lastUserInput: "ulw: fix parser", cwd }, { HOME: home }).stdout),
    {},
  );

  // enabled_expansions excluding ultrawork suppresses injection; including it allows injection.
  writeFileSync(
    path.join(home, ".omo", "omo.jsonc"),
    JSON.stringify({ keyword_detector: { enabled_expansions: ["team"] } }),
  );
  assert.deepEqual(
    JSON.parse(runHook({ invocationNum: 0, lastUserInput: "ulw: fix parser", cwd }, { HOME: home }).stdout),
    {},
  );

  writeFileSync(
    path.join(home, ".omo", "omo.jsonc"),
    JSON.stringify({ keyword_detector: { enabled_expansions: ["ultrawork"] } }),
  );
  assert.ok(
    JSON.parse(runHook({ invocationNum: 0, lastUserInput: "ulw: fix parser", cwd }, { HOME: home }).stdout)
      .injectSteps.length > 0,
  );

  // Project [native] disabled_skills overrides user allowance.
  writeFileSync(
    path.join(cwd, ".omo", "omo.jsonc"),
    JSON.stringify({ "[native]": { disabled_skills: ["ultrawork"] } }),
  );
  assert.deepEqual(
    JSON.parse(runHook({ invocationNum: 0, lastUserInput: "ulw: fix parser", cwd }, { HOME: home }).stdout),
    {},
  );

  // Malformed project omo.jsonc fails open.
  writeFileSync(path.join(cwd, ".omo", "omo.jsonc"), "{ not valid json");
  assert.ok(
    JSON.parse(runHook({ invocationNum: 0, lastUserInput: "ulw: fix parser", cwd }, { HOME: home }).stdout)
      .injectSteps.length > 0,
  );
});

function runHook(input, env = {}) {
  const result = spawnSync(process.execPath, [hookPath], {
    cwd: pluginRoot,
    encoding: "utf8",
    input: JSON.stringify(input),
    timeout: 3000,
    env: { ...process.env, HOME: cleanHome, ...env },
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
