---
name: review-work
description: Run manual QA on the changed behavior, then ask one independent Antigravity gate reviewer to assess the goal and evidence.
---

# Review work

Gather the user's objective, constraints, changed files and diff, touched callers, nearby instructions and prior behavior. Enumerate the expected acceptance conditions before inspecting outcomes. Cite relevant repository lines or artifacts.

The coordinating agent exercises the real surface first. Use a temporary workspace or fixture, drive at least the success and relevant failure case, and observe the CLI output, persisted state, HTTP response or rendered UI. Record the command or interaction, expected and actual result, artifact path and cleanup. A test run can support a finding. A claim about a surface needs an observation of that surface.

Invoke one `omo-native-gate-reviewer` subagent, using the independent code reviewer if that is the available review role. Send the goal, scope, paths, exact evidence and requested verdict. Ask it to check correctness, regressions, security and missed context, and relate each acceptance condition to a receipt. Give it workspace-readable evidence because it starts without the lead's history. Wait for the actual report. Keep findings distinct from the reviewer's questions.

Classify the outcome as PASS, FAIL or INCONCLUSIVE. A reproduced material failure blocks acceptance. Missing real QA or an unavailable independent reviewer leaves that gate inconclusive. State affected paths and severity, exact reproduction, gaps and the evidence supporting the verdict. Fixes and external publication follow the user's scope.
