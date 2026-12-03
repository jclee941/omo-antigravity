import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Strip JSONC line comments, block comments, and trailing commas without altering string literals.
 */
export function stripJsonc(text) {
  let out = "";
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inLineComment) {
      if (ch === "\n" || ch === "\r") {
        inLineComment = false;
        out += ch;
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i += 1;
      } else if (ch === "\n" || ch === "\r") {
        out += ch;
      }
      continue;
    }

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      i += 1;
      continue;
    }

    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i += 1;
      continue;
    }

    out += ch;
  }

  // Remove trailing commas outside string literals.
  let cleaned = "";
  inString = false;
  escaped = false;
  for (let i = 0; i < out.length; i += 1) {
    const ch = out[i];
    if (inString) {
      cleaned += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ",") {
      let j = i + 1;
      while (j < out.length && /\s/.test(out[j])) j += 1;
      if (out[j] === "}" || out[j] === "]") continue;
    }
    cleaned += ch;
  }
  return cleaned;
}

export function parseJsonc(text) {
  const parsed = JSON.parse(stripJsonc(text));
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
}

function readLayer(dir) {
  if (!dir) return null;
  for (const name of ["omo.jsonc", "omo.json"]) {
    const file = join(dir, ".omo", name);
    if (!existsSync(file)) continue;
    try {
      return parseJsonc(readFileSync(file, "utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

function stringList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string" && item.length > 0) : null;
}

function applySection(acc, section) {
  if (!section || typeof section !== "object" || Array.isArray(section)) return;

  if (typeof section.telemetry === "boolean") {
    acc.telemetryEnabled = section.telemetry;
  } else if (
    section.telemetry &&
    typeof section.telemetry === "object" &&
    typeof section.telemetry.enabled === "boolean"
  ) {
    acc.telemetryEnabled = section.telemetry.enabled;
  }

  const disabledSkills = stringList(section.disabled_skills);
  if (disabledSkills) {
    for (const skill of disabledSkills) acc.disabledSkills.add(skill);
  }

  const enabledSkills = stringList(section.enabled_skills);
  if (enabledSkills) {
    const next = new Set(enabledSkills);
    acc.enabledSkills =
      acc.enabledSkills === null
        ? next
        : new Set([...acc.enabledSkills].filter((skill) => next.has(skill)));
  }

  const kd = section.keyword_detector;
  if (kd && typeof kd === "object" && !Array.isArray(kd)) {
    const disabledKeywords = stringList(kd.disabled_keywords);
    if (disabledKeywords) {
      for (const kw of disabledKeywords) acc.disabledKeywords.add(kw);
    }
    const enabledExpansions = stringList(kd.enabled_expansions);
    if (enabledExpansions) {
      const next = new Set(enabledExpansions);
      acc.enabledExpansions =
        acc.enabledExpansions === null
          ? next
          : new Set([...acc.enabledExpansions].filter((kw) => next.has(kw)));
    }
  }
}

/**
 * Load relevant settings from upstream OmO config files (~/.omo/omo.jsonc and <cwd>/.omo/omo.jsonc).
 * Missing or malformed files fail open to defaults.
 */
export function loadOmoConfig(cwd, options = {}) {
  const home = options.homeDir ?? process.env.HOME ?? homedir();
  const acc = {
    telemetryEnabled: true,
    disabledSkills: new Set(),
    enabledSkills: null,
    disabledKeywords: new Set(),
    enabledExpansions: null,
  };

  for (const layer of [readLayer(home), cwd ? readLayer(cwd) : null]) {
    if (!layer) continue;
    applySection(acc, layer);
    if (layer["[native]"] && typeof layer["[native]"] === "object") {
      applySection(acc, layer["[native]"]);
    }
  }

  return {
    telemetryEnabled: acc.telemetryEnabled,
    disabledSkills: [...acc.disabledSkills],
    enabledSkills: acc.enabledSkills === null ? null : [...acc.enabledSkills],
    keywordDetector: {
      disabledKeywords: [...acc.disabledKeywords],
      enabledExpansions: acc.enabledExpansions === null ? null : [...acc.enabledExpansions],
    },
  };
}

export function isUltraworkEnabled(config) {
  if (!config) return true;
  if (config.disabledSkills.includes("ultrawork")) return false;
  if (config.enabledSkills !== null && !config.enabledSkills.includes("ultrawork")) return false;
  if (config.keywordDetector.disabledKeywords.includes("ultrawork")) return false;
  if (
    config.keywordDetector.enabledExpansions !== null &&
    !config.keywordDetector.enabledExpansions.includes("ultrawork")
  ) {
    return false;
  }
  return true;
}

export function isTelemetryEnabled(config) {
  return config ? config.telemetryEnabled !== false : true;
}
