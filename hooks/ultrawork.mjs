import { open, readFile } from "node:fs/promises";
import process from "node:process";
import { classifyUltraworkInput } from "../runtime/senpi/classify-input.mjs";

const HOOK_MARKER = "OMO_ULTRAWORK_HOOK_MARKER_V1";
const MAX_TRANSCRIPT_BYTES = 256 * 1024;
process.stdout.write(await buildHookOutput(parseInput(await readStdin())));

async function buildHookOutput(input) {
  if (
    input === undefined ||
    input.invocationNum !== 0 ||
    !isExplicitUltraworkRequest(input.lastUserInput) ||
    (await wasInjectedForCurrentUserInput(input.transcriptPath))
  ) {
    return "{}";
  }

  let skill;
  try {
    skill = await readFile(
      new URL("../skills/ultrawork/SKILL.md", import.meta.url),
      "utf8",
    );
  } catch {
    return "{}";
  }

  const instruction = [
    HOOK_MARKER,
    "The current user request explicitly invokes OmO ultrawork.",
    "Follow the installed OmO ultrawork skill below.",
    "Keep the user's requested outcome, workspace instructions, and existing permission requirements in effect.",
    "Keep this mode scoped to the work the user asked for.",
    /^\s*(?:mass[ -]+ulw|mulw)\b/i.test(input.lastUserInput) ? "Use the mass-ulw skill to build and verify the task graph for this request." : "",
    skill,
  ].join(" ");
  return JSON.stringify({
    injectSteps: [{ systemMessage: { systemMessage: instruction } }],
  });
}

function parseInput(text) {
  try {
    const value = JSON.parse(text);
    return typeof value === "object" && value !== null ? value : undefined;
  } catch {
    return undefined;
  }
}

async function wasInjectedForCurrentUserInput(transcriptPath) {
  if (typeof transcriptPath !== "string" || transcriptPath.length === 0) {
    return false;
  }

  let transcript;
  try {
    transcript = await open(transcriptPath, "r");
    const { size } = await transcript.stat();
    const start = Math.max(0, size - MAX_TRANSCRIPT_BYTES);
    const buffer = Buffer.alloc(size - start);
    if (buffer.length === 0) return false;
    await transcript.read(buffer, 0, buffer.length, start);

    let text = buffer.toString("utf8");
    if (start > 0) {
      const firstLineEnd = text.indexOf("\n");
      if (firstLineEnd < 0) return false;
      text = text.slice(firstLineEnd + 1);
    }

    let markerSeen = false;
    const lines = text.split(/\r?\n/);
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index];
      if (line === undefined || line.trim().length === 0) continue;

      let row;
      try {
        row = JSON.parse(line);
      } catch {
        continue;
      }

      if (row?.type === "USER_INPUT") return markerSeen;
      if (
        row?.type === "SYSTEM_MESSAGE" &&
        typeof row.content === "string" &&
        row.content.includes(HOOK_MARKER)
      ) {
        markerSeen = true;
      }
    }
  } catch {
    return false;
  } finally {
    await transcript?.close().catch(() => {});
  }
  return false;
}

function isExplicitUltraworkRequest(value) {
  if (typeof value !== "string" || value.trimStart().startsWith("/omo:")) return false;
  // The agy hook also receives informational questions in lastUserInput.
  if (/^\s*(?:what (?:does|is)|how does)\b/i.test(value) && /[?？]\s*$/.test(value)) return false;
  const text = value.replace(/^\s*\/(?=ulw\b|ultrawork\b)/i, "");
  if (/^\s*mulw(?:[\s:]|$)/i.test(text)) return true;
  return classifyUltraworkInput(
    { text, source: "interactive", attribution: "user" },
    { wasArmed: false, compactRearmPending: false },
  ).effective;
}

function readStdin() {
  return new Promise((resolve) => {
    let text = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      text += chunk;
    });
    process.stdin.once("error", () => resolve(text));
    process.stdin.once("end", () => resolve(text));
  });
}
