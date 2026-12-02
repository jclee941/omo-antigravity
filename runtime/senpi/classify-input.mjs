// ../../../../tmp/tmp.SvtyjXGveg/upstream/packages/omo-senpi/src/components/skill-pointers/strip-quoted-regions.ts
var INJECTED_BLOCK = /<(omo-[a-z0-9-]+-(?:pointer|mode)|ultrawork-mode|omo-ultrawork-reminder)>[\s\S]*?<\/\1>/gi;
var INLINE_CODE = /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g;
var RELAY_HEADER = /^\s*(?:\[(?:[A-Z][A-Z0-9_-]{2,}|[\w.:@#-]+(?: via [\w.:@#-]+)* -> [\w.:@#-]+[^\]\n]{0,160})\]|[A-Z][\w.-]{0,30} \([^()\s]{1,40}\)(?:, | to )[\w.-]{1,40}:)/;
var BLOCK_QUOTE_LINE = /^ {0,3}>[^\n]*/gm;
var DOUBLE_QUOTED = /"[^"\n]*"|\u201C[^\u201D\n]*\u201D/g;
var SINGLE_QUOTED = /(?<![\w'])'[^'\n]{1,200}'(?![\w])|\u2018[^\u2019\n]{1,200}\u2019/g;
var URL_SPAN = /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s<>"'`]+/gi;
var NEGATED_INVOCATION = /\b(?:do\s+not|don['\u2019]t|dont|never)\s+(?:load|use|run|invoke|start|trigger|arm|enable)\b[^.;:!?\n]*?(?=[.;:!?\n]|\s(?:but|then|instead|however)\b|\s[\u2014\u2013-]\s|$)/gi;
var PROHIBITED_ITEM = String.raw`(?:mass[-\s]?)?(?:ultrawork|ulw)(?:[-_](?:loop|plan|research|execute|mass))?\b`;
var PROHIBITED_KEYWORD = new RegExp(String.raw`\b(?:avoid(?:ing)?|skip(?:ping)?|without|no|never|do\s+not|don['\u2019]t|dont)\s+(?:(?:using|use\s+of|the)\s+)?` + String.raw`${PROHIBITED_ITEM}(?:(?:\s*,\s*${PROHIBITED_ITEM})*\s*,?\s*(?:or|and|nor|\/)\s*${PROHIBITED_ITEM})?`, "gi");
var NOT_AFTER_IDENTIFIER = String.raw`(?<![A-Za-z0-9][-_.]|[/\\])`;
var NOT_BEFORE_PATH = String.raw`(?![-_.]?[A-Za-z0-9]*[/\\])`;
var SEGMENT_END = String.raw`(?![-_.]?[A-Za-z0-9])`;
var NOT_INTO_IDENTIFIER = String.raw`(?![-_](?!(?:loop|plan|research|execute|mass)${SEGMENT_END})[A-Za-z0-9]|\.[A-Za-z0-9])`;
function mask(region) {
  return region.replace(/[^\r\n]/g, "\x00");
}
function stripQuotedSpans(text) {
  if (RELAY_HEADER.test(text))
    return mask(text);
  let visible = text.replace(INJECTED_BLOCK, mask);
  const fenceStart = /^ {0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/gm;
  while (true) {
    const opening = fenceStart.exec(visible);
    if (opening === null)
      break;
    const fence = opening[1];
    const fenceEnd = new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*\\r?$`, "gm");
    fenceEnd.lastIndex = fenceStart.lastIndex;
    const closing = fenceEnd.exec(visible);
    const end = closing === null ? visible.length : fenceEnd.lastIndex;
    visible = visible.slice(0, opening.index) + mask(visible.slice(opening.index, end)) + visible.slice(end);
    fenceStart.lastIndex = end;
  }
  return visible.replace(INLINE_CODE, mask).replace(BLOCK_QUOTE_LINE, mask).replace(DOUBLE_QUOTED, mask).replace(SINGLE_QUOTED, mask).replace(URL_SPAN, mask);
}
function maskNegatedInvocations(text) {
  return text.replace(NEGATED_INVOCATION, mask).replace(PROHIBITED_KEYWORD, mask);
}
function stripQuotedRegions(text) {
  return maskNegatedInvocations(stripQuotedSpans(text));
}

// ../../../../tmp/tmp.SvtyjXGveg/upstream/packages/omo-senpi/src/components/ultrawork/classify-input.ts
var ULTRAWORK_KEYWORD = /\b(?:ultrawork|ulw)\b/i;
var ULTRAWORK_CURRENT_PROMPT_PATTERN = new RegExp(String.raw`${NOT_AFTER_IDENTIFIER}\b(?:ultrawork|ulw)\b${NOT_INTO_IDENTIFIER}${NOT_BEFORE_PATH}`, "i");
var ULTRAWORK_MODE_OPEN_TAG = "<ultrawork-mode>";
var ULTRAWORK_MODE_CLOSE_TAG = "</ultrawork-mode>";
var SKILL_COMMAND_PREFIX = "/skill:";
var ULTRAWORK_SKILL_NAME = "ultrawork";
function isUltraworkInput(text) {
  return ULTRAWORK_CURRENT_PROMPT_PATTERN.test(stripQuotedRegions(text));
}
function classifyUltraworkInput(input, snapshot) {
  const quotedText = stripQuotedSpans(input.text);
  const visibleText = maskNegatedInvocations(input.maskMentions ? input.maskMentions(quotedText) : quotedText);
  const matches = [...visibleText.matchAll(new RegExp(ULTRAWORK_CURRENT_PROMPT_PATTERN.source, "gi"))];
  let matchedUlw = false;
  let matchedUltrawork = false;
  for (const match of matches) {
    if (match[0].toLowerCase() === "ulw") {
      matchedUlw = true;
    } else {
      matchedUltrawork = true;
    }
  }
  const base = {
    matchedUlw,
    matchedUltrawork,
    occurrenceCount: matches.length
  };
  if (input.sessionRole !== undefined) {
    return { ...base, effective: false, stage: "none", route: "none", suppressionReason: "child_session" };
  }
  if (input.source === "extension") {
    return { ...base, effective: false, stage: "none", route: "none", suppressionReason: "extension_source" };
  }
  if (input.attribution === "agent") {
    return { ...base, effective: false, stage: "none", route: "none", suppressionReason: "agent_input" };
  }
  if (matches.length === 0) {
    const suppressionReason = ULTRAWORK_KEYWORD.test(visibleText) ? "identifier_reference" : ULTRAWORK_KEYWORD.test(quotedText) ? "negated_mention" : "no_keyword";
    return { ...base, effective: false, stage: "none", route: "none", suppressionReason };
  }
  if (input.text.includes(ULTRAWORK_MODE_OPEN_TAG) && input.text.includes(ULTRAWORK_MODE_CLOSE_TAG)) {
    return {
      ...base,
      effective: false,
      stage: "none",
      route: "embedded_directive",
      suppressionReason: "embedded_directive"
    };
  }
  let route = "direct";
  if (input.text.startsWith(SKILL_COMMAND_PREFIX)) {
    const spaceIndex = input.text.indexOf(" ");
    const skillName = spaceIndex === -1 ? input.text.slice(SKILL_COMMAND_PREFIX.length) : input.text.slice(SKILL_COMMAND_PREFIX.length, spaceIndex);
    if (skillName === ULTRAWORK_SKILL_NAME) {
      return {
        ...base,
        effective: false,
        stage: "none",
        route: "skill_expansion",
        suppressionReason: "skill_expansion"
      };
    }
    const argsStart = spaceIndex === -1 ? input.text.length : spaceIndex + 1;
    const matchedInArgs = matches.some((match) => (match.index ?? -1) >= argsStart);
    if (!matchedInArgs) {
      return { ...base, effective: false, stage: "none", route: "none", suppressionReason: "skill_name_only" };
    }
    route = "skill_args";
  }
  const stage = snapshot.compactRearmPending ? "post_compact_rearm" : snapshot.wasArmed ? "remention" : "first_arm";
  return { ...base, effective: true, stage, route, suppressionReason: "none" };
}
export {
  classifyUltraworkInput,
  isUltraworkInput
};
