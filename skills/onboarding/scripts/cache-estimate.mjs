// Modified from the Senpi-native onboarding savings procedure. Only explicit input files are read.
import { readFileSync } from 'node:fs';

const [pricesFile, ...files] = process.argv.slice(2);
if (!pricesFile || !files.length) {
  console.error('Usage: node cache-estimate.mjs MODEL-PRICE-CATALOG.json SENPI-SESSION.jsonl [...]');
  process.exit(2);
}
const prices = JSON.parse(readFileSync(pricesFile, 'utf8'));
const priceKeys = ['input', 'cache_read', 'cache_write', 'output'];
const keys = ['input', 'cacheRead', 'cacheWrite', 'output'];
const counts = { includedSessions: 0, insufficientSessions: 0, zeroInputSessions: 0, invalidTimestamps: 0 };
const tokens = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
let actual = 0;
let savings = 0;

function priceFor(provider, model) {
  const direct = prices[provider]?.models?.[model];
  if (direct) return direct.cost;
  const match = Object.keys(prices).sort().find(id => Object.hasOwn(prices[id].models ?? {}, model));
  return match ? prices[match].models[model].cost : undefined;
}

for (const file of [...new Set(files)].sort()) {
  const records = readFileSync(file, 'utf8').split(/\r?\n/).filter(line => line.trim())
    .map(line => JSON.parse(line)).filter(row => {
      if (typeof row.timestamp === 'string' && Number.isFinite(Date.parse(row.timestamp))) return true;
      counts.invalidTimestamps++;
      return false;
    });
  let selected = records.find(row => row.type === 'model_change' && row.provider && row.modelId);
  const entries = [];
  let incomplete = false;
  for (const row of records) {
    if (row.type === 'model_change') selected = row;
    if (row.type !== 'message' || !row.message?.usage) continue;
    const { provider, model, usage } = row.message;
    const price = provider && model ? priceFor(provider, model) : priceFor(selected?.provider, selected?.modelId);
    if (keys.some(key => !Number.isSafeInteger(usage[key]) || usage[key] < 0)) incomplete = true;
    entries.push({ usage, price });
  }
  if (incomplete || !entries.length) {
    counts.insufficientSessions++;
    continue;
  }
  if (entries.every(({ usage }) => usage.input + usage.cacheRead + usage.cacheWrite === 0)) {
    counts.zeroInputSessions++;
    continue;
  }
  if (entries.some(({ price }) => priceKeys.some(key => !Number.isFinite(price?.[key]) || price[key] < 0))) {
    counts.insufficientSessions++;
    continue;
  }
  counts.includedSessions++;
  for (const { price, usage } of entries) {
    for (const [i, key] of keys.entries()) {
      tokens[key] += usage[key];
      actual += usage[key] * price[priceKeys[i]] / 1_000_000;
    }
    savings += usage.cacheRead * (price.input - price.cache_read) / 1_000_000;
  }
}
const input = tokens.input + tokens.cacheRead + tokens.cacheWrite;
const round = value => Math.round(value * 100) / 100;
console.log(JSON.stringify({ kind: 'estimate', ...counts, pricedTokens: tokens,
  cacheReadPercent: input ? round(100 * tokens.cacheRead / input) : null,
  estimatedCostUsd: input ? round(actual) : null, coldReadBaselineUsd: input ? round(actual + savings) : null,
  estimatedCacheReadSavingsUsd: input ? round(savings) : null }, null, 2));
