import { open, readFile } from "node:fs/promises";
import process from "node:process";
import { isUltraworkEnabled, loadOmoConfig } from "../runtime/omo-config.mjs";
import { classifyUltraworkInput } from "../runtime/senpi/classify-input.mjs";

const HOOK_MARKER = "OMO_ULTRAWORK_HOOK_MARKER_V1";
const MAX_TRANSCRIPT_BYTES = 256 * 1024;

async function buildHookOutput(input) {
  if (
    input === undefined ||
    input.invocationNum !== 0 ||
    !isExplicitUltraworkRequest(input.lastUserInput) ||
    !isUltraworkEnabled(loadOmoConfig(typeof input.cwd === "string" ? input.cwd : undefined)) ||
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

const KEYWORD = String.raw`(?:mass[- ])?(?:ultrawork|ulw)(?:[-_](?:loop|plan|research|execute|mass))?`;
const KOREAN_PART = String.raw`(?:\s*(?:모드|스킬|훅|키워드))`;
// agy passes every user message to the hook. In these forms the message asks about the keyword,
// reports on it or declines it, so it does not request the mode.
const KEYWORD_IS_NOT_A_REQUEST = [
  String.raw`\b(?:explain|describe|define|about|regarding)\s+(?:(?:what|how|why)\s+)?(?:(?:the|an?|this|that)\s+)?${KEYWORD}\b`,
  String.raw`(?:^|[.!?]\s+)(?:is|are|was|does|did|can|could|should|will|would|has|what(?:'s|\s+(?:is|does|are))|how\s+(?:does|do|did|is)|why\s+(?:does|did|is|are)|when\s+(?:does|is|should))\s+(?:(?:the|an?|this|that)\s+)?${KEYWORD}\b`,
  String.raw`\b${KEYWORD}(?:\s+mode)?\s+(?:is|isn't|was|wasn't|does|doesn't|did|didn't|means?|stands|works?|fails?|failed)\b`,
  String.raw`\b${KEYWORD}\s+(?:hook|skill|keyword|trigger|directive|classifier|marker)\s+(?:is|isn't|was|wasn't|does|doesn't|did|didn't|never|always|won't|can't|cannot|keeps?|fails?|failed|works?|runs?|ran|fires?|fired|loads?|loaded|triggers?|triggered|injects?|injected|breaks?|broke)\b`,
  String.raw`${KEYWORD}(?:(?:가|는|란|이란|라는)|${KOREAN_PART}(?:가|이|는|은|란))(?![가-힣])`,
  String.raw`${KEYWORD}${KOREAN_PART}?\s*(?:뭐|뭔|뭣|무엇|무슨)\S{0,5}\s*[?？.!]*\s*$`,
  String.raw`${KEYWORD}${KOREAN_PART}?(?:를|을|에\s*대해서?|\s*뭔지)?\s*(?:좀\s*)?(?:(?:설명|소개)\s*(?:좀\s*)?(?:해|부탁)|알려\s*[줘주줄])`,
  String.raw`${KEYWORD}(?:\s*모드)?(?:를|을)?\s*(?:쓰면|켜면|사용하면|붙이면|하면)[^\n]*[?？]\s*$`,
  String.raw`${KEYWORD}(?:\s*모드)?(?:은|는|을|를|도)?\s*(?:없이|말고|빼고|끄고|제외하고|(?:쓰|사용하|하|켜|돌리|걸|적용하|넣)지\s*(?:말|마|않|못))`,
].map((source) => new RegExp(source, "gim"));

const mention = new RegExp(KEYWORD, "i");
const mask = text => "\x00".repeat(text.length);

// A later cancellation revokes an earlier request, including a leading "ulw:" tag.
// Match the mode as the object so "ulw: 배포를 취소해" still requests the mode.
const modeTarget = String.raw`(?:\b${KEYWORD}\b|(?:이|그)\s*모드)`;
const particle = String.raw`(?:도|는|만)?요?`;
const off = String.raw`(?:꺼(?:\s*(?:줘요?|주세요)|요)?|끄(?:고${particle}|자|세요)|(?:취소|해제|중지|중단|비활성화)(?:해(?:\s*(?:줘요?|주세요)|요)?|하(?:고${particle}|자|세요))|없이${particle}|(?:말고|빼고|제외하고)(?:서)?${particle}|(?:쓰|사용하|하|켜|돌리|걸|적용하|넣)지\s*(?:말고${particle}|말아(?:\s*(?:줘요?|주세요)|요)?|마(?:세요|요)?))`;
const modeCommand = new RegExp(
  String.raw`${modeTarget}(?:\s*(?:모드|실행))?(?:은|는|을|를|도)?\s*(?:좀\s*)?(?:(?<off>${off})|(?:다시\s*)?켜(?:\s*(?:줘요?|주세요)|요)?)(?=[\s,.!?;:，。！？]|$)`, "gi",
);

function afterModeCorrections(visible) {
  let start = 0;
  let resumed = false;
  for (const command of visible.matchAll(modeCommand)) {
    const named = mention.test(command[0]);
    if (!named && !mention.test(visible.slice(0, command.index))) continue;
    if (command.groups.off) {
      start = command.index + command[0].length;
      resumed = false;
    } else if (!named && start > 0) {
      resumed = true;
    }
  }
  const remaining = visible.slice(start);
  return resumed ? "ulw " + remaining : remaining;
}

function maskNonRequests(visible) {
  let text = afterModeCorrections(visible);
  if (/^\s*(?:ulw|ultrawork)\s*[:,]/i.test(text)) return text;
  text = text.replace(/^\s*(?:what (?:does|is)|how does)\b[^.!?？\n]*[?？]/i, mask);
  for (const pattern of KEYWORD_IS_NOT_A_REQUEST) {
    text = text.replace(pattern, phrase => phrase.replace(mention, mask));
  }
  return text;
}

function isExplicitUltraworkRequest(value) {
  if (typeof value !== "string" || value.trimStart().startsWith("/omo:")) return false;
  const text = value.replace(/^\s*\/(?=ulw\b|ultrawork\b)/i, "");
  // The native classifier recognizes standalone ulw; normalize the mass alias to that spelling.
  const input = text.replace(/^(\s*)(?:mass[- ]+ulw|mulw)(?=[\s:]|$)/i, "$1ulw");
  return classifyUltraworkInput(
    { text: input, source: "interactive", attribution: "user", maskMentions: maskNonRequests },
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

process.stdout.write(await buildHookOutput(parseInput(await readStdin())));
