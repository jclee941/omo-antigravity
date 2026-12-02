#!/usr/bin/env bash
set -euo pipefail
# Modified for Antigravity to exercise the shipped estimator on the original Senpi fixture.
skill=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

TMPDIR_QA=$(mktemp -d)
trap 'rm -rf "$TMPDIR_QA"' EXIT

cat > "$TMPDIR_QA/models.json" <<'EOF'
{
  "zeta": {"models": {"model-only": {"cost": {"input": 9, "output": 90, "cache_read": 0.9, "cache_write": 11}}}},
  "anthropic": {"models": {"model-a": {"cost": {"input": 3, "output": 15, "cache_read": 0.3, "cache_write": 3.75}}}},
  "alpha": {"models": {"model-only": {"cost": {"input": 4, "output": 20, "cache_read": 0.4, "cache_write": 5}}}},
  "openai": {"models": {
    "model-b": {"cost": {"input": 2, "output": 10, "cache_read": 0.2, "cache_write": 2.5}},
    "model-c": {"cost": {"input": 1, "output": 5, "cache_read": 0.1}}
  }}
}
EOF

cat > "$TMPDIR_QA/2026-07-01-s1.jsonl" <<'EOF'
{"type":"session","id":"s1","timestamp":"2026-07-01T00:00:00Z"}
{"type":"message","timestamp":"2026-07-01T00:00:00.000Z","message":{"role":"assistant","usage":{"input":100000,"output":20000,"cacheRead":400000,"cacheWrite":50000}}}
{"type":"model_change","provider":"anthropic","modelId":"model-a","timestamp":"2026-07-01T00:00:00.001Z"}
{"type":"message","timestamp":"2026-07-01T00:00:00.001Z","message":{"role":"assistant","provider":"openai","model":"model-b","usage":{"input":200000,"output":30000,"cacheRead":0,"cacheWrite":100000}}}
{"type":"model_change","provider":"openai","modelId":"model-b","timestamp":"2026-07-01T00:00:00.002Z"}
{"type":"message","timestamp":"2026-07-01T00:00:00.002Z","message":{"role":"assistant","usage":{"input":0,"output":100000,"cacheRead":0,"cacheWrite":0}}}
{"type":"message","timestamp":"not-a-date","message":{"role":"assistant","provider":"anthropic","model":"model-a","usage":{"input":9000000,"output":9000000,"cacheRead":9000000,"cacheWrite":9000000}}}
EOF

cat > "$TMPDIR_QA/2026-07-02-s2.jsonl" <<'EOF'
{"type":"session","id":"s2","timestamp":"2026-07-02T00:00:00Z"}
{"type":"message","timestamp":"2026-07-02T00:00:01Z","message":{"role":"assistant","provider":"missing","model":"model-only","usage":{"input":50000,"output":10000,"cacheRead":50000,"cacheWrite":0}}}
EOF

cat > "$TMPDIR_QA/2026-07-03-insufficient.jsonl" <<'EOF'
{"type":"model_change","provider":"openai","modelId":"model-c","timestamp":"2026-07-03T00:00:00Z"}
{"type":"message","timestamp":"2026-07-03T00:00:01Z","message":{"role":"assistant","usage":{"input":100000,"output":10000,"cacheRead":100000,"cacheWrite":10000}}}
EOF

cat > "$TMPDIR_QA/2026-07-04-zero.jsonl" <<'EOF'
{"type":"model_change","provider":"openai","modelId":"model-b","timestamp":"2026-07-04T00:00:00Z"}
{"type":"message","timestamp":"2026-07-04T00:00:01Z","message":{"role":"assistant","usage":{"input":0,"output":100000,"cacheRead":0,"cacheWrite":0}}}
EOF


node "$skill/cache-estimate.mjs" "$TMPDIR_QA/models.json" "$TMPDIR_QA"/*.jsonl | jq -e '
  .includedSessions == 2 and .insufficientSessions == 1 and .zeroInputSessions == 1 and
  .invalidTimestamps == 1 and .cacheReadPercent == 47.37 and .estimatedCostUsd == 3.28 and
  .coldReadBaselineUsd == 4.54 and .estimatedCacheReadSavingsUsd == 1.26' >/dev/null
echo "PASS: Senpi cache and savings fixture"
