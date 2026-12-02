// Port of Senpi's saved graph loader for the Antigravity terminal.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

function readDefinitionText(name) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) throw new Error('Invalid saved graph name')
  const dirs = [...(process.env.OMO_DAG_LIBRARY ?? '').split(delimiter).filter(Boolean),
    join(process.cwd(), '.omo', 'dags'), join(homedir(), '.omo', 'dags')]
  for (const dir of dirs) {
    try { return readFileSync(join(dir, name + '.json'), 'utf8') }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  throw new Error('Saved graph not found: ' + name)
}

function utcVars(finalKey, now) {
  const stamp = now.toISOString()
  const date = stamp.slice(0, 10).replaceAll("-", "")
  const datetime = `${date}-${stamp.slice(11, 19).replaceAll(":", "")}`
  return { key: finalKey, date, datetime }
}

function fillPlaceholders(value, vars) {
  if (typeof value === "string") {
    return value.replaceAll("{{key}}", vars.key).replaceAll("{{date}}", vars.date).replaceAll("{{datetime}}", vars.datetime)
  }
  if (Array.isArray(value)) {
    return value.map((entry) => fillPlaceholders(entry, vars))
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([field, entry]) => [field, fillPlaceholders(entry, vars)]))
  }
  return value
}

export function load(name, options) {
  const text = readDefinitionText(name)
  const definition = JSON.parse(text)
  if (typeof definition.key !== "string" || definition.key === "") {
    throw new Error(`dag library: definition "${name}" needs a non-empty string key (the base idempotency key).`)
  }
  if (!Array.isArray(definition.nodes) || definition.nodes.length === 0) {
    throw new Error(`dag library: definition "${name}" needs a non-empty nodes array.`)
  }
  const suffix = options?.suffix
  const now = new Date()
  const finalKey = suffix === "" ? definition.key : `${definition.key}-${suffix ?? utcVars("", now).datetime}`
  return { ...fillPlaceholders(definition, utcVars(finalKey, now)), key: finalKey }
}

