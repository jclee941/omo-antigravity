---
name: remove-ai-slops
description: Clean up recent changes or explicit files, preserving behavior and proving whether candidate test removals are safe.
---

# Clean up a change

Use the user's file list or the changed paths in the requested branch diff. Inspect the merge base, staged and unstaged changes and callers before editing. Record the intended behavior and establish the relevant baseline. Preserve unrelated work.

For each changed unit, first decide whether the feature is needed, whether existing project code can do it, and whether the platform or an installed dependency already provides it. Simplify what remains. Look for dead wrappers, duplicated branches, needless conversions, broad error suppression, redundant defensive checks, comments that restate the code and unnecessary I/O. Preserve public contracts, edge cases, cleanup, error details and compatibility with persisted data. Require measurements before changing a subtle algorithm for performance.

Audit each in-scope test as retain, fix, consolidate or delete. Name the contract and keeper. A prose pin, copied implementation inventory, mock echo or assertion that cannot fail merits investigation. Protect machine-consumed schema, release payloads and real regressions. Read the installed programming skill's testing references when available. Before removing behavioral coverage, introduce one reversible fault in an isolated copy, run candidate and keeper, and restore the exact source bytes. A keeper must catch the fault. Keep a candidate that provides the only proof, or move its discriminating case into the keeper and demonstrate the failure again. For a pure prose pin, identify the assertion and show that no consumer reads that literal. Record proof for each proposed cut.

For larger changes assign independent production files to `omo-worker` delegates, retain sole ownership of each file and serialize mutation checks. Re-run baseline commands and a representative real entry point. Review the resulting diff for altered behavior or unsupported cuts. Report removals, proof receipts, actual outcomes and any retained uncertainty.
