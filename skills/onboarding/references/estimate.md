# Cached-read estimate

Use selected local Senpi JSONL v3 usage logs and a saved models.dev-compatible catalog with dated, per-million-token USD prices. Record the catalog's date and provider. The helper reads the listed files and emits aggregate counts. Agy conversation presence alone cannot establish token usage, caching rate or price.

Message provider and model identify their price first. Missing message identity falls back to the active model-change record, including the first later change for earlier messages. The upstream fallback for an unknown provider matches an exact model identifier in sorted provider order; disclose that assumption when it can affect the estimate. Invalid timestamps are excluded. An unpriced or incomplete session is excluded in full. A session with no input contributes no estimate.

Inputs are ordinary input + cache reads + cache writes. Cache-read rate is cache reads divided by the combined input. Estimated cost applies the matching input, output, cache-read and cache-write rates. The baseline replaces the cache-read price with the ordinary input price while preserving cache writes and output. The difference estimates the value of reads served from cache for this workload. The helper rounds monetary figures at the end, and outputs null when no session can be priced.

Reproduce the pinned numeric example with `bash "$skill/scripts/test-savings.sh"`. The fixture uses local logs and synthetic prices, and exercises the shipped estimator.
