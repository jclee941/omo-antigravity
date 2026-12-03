---
name: mass-ulw
description: "Compile OmO dependency graphs, run eligible nodes with Antigravity subagents, and persist attempts, evidence, failures and recovery in the workspace."
---

# Mass ultrawork

Use one graph for a phase whose work and handoff files can be described in advance. Read the [pinned planning reference](references/planning.md) for decomposition, specialized categories, write scopes, verification and the task prompt contract. A node prompt supplies `TASK`, `DELIVERABLE`, `SCOPE`, `VERIFY` and `STOP WHEN`. Edges order execution. Give both sides an explicit handoff path if one consumes data from another. An independent verifier or the lead checks the actual deliverables.

A graph is JSON with a stable `key`, human `name` and a `nodes` array. Each node requires `id`, `prompt` and one of `category` or `subagent_type`; `dependsOn` lists its predecessor IDs. Example:

```json
{"key":"settings-audit","name":"Audit the settings loader","nodes":[
  {"id":"trace","category":"quick","prompt":"TASK: Trace the settings entry point. DELIVERABLE: trace.md with file and line. SCOPE: read src and write trace.md. VERIFY: cite the actual call. STOP WHEN: trace.md exists."},
  {"id":"check","subagent_type":"omo-reviewer","dependsOn":["trace"],"prompt":"TASK: Check trace.md against source. DELIVERABLE: confirmed location or discrepancy. SCOPE: read only. VERIFY: inspect the cited call. STOP WHEN: evidence is recorded."}
]}
```

From the target repository, substitute the absolute installed skill directory for `<skill-dir>` in each direct terminal command. The Antigravity driver uses Node and the plugin's shared workspace journal. Its compiler is built from Senpi's actual dependency graph implementation.

```sh
node "<skill-dir>/scripts/graph.mjs" check graph.json
node "<skill-dir>/scripts/graph.mjs" start graph.json
node "<skill-dir>/scripts/graph.mjs" begin settings-audit trace
```

1. `check` returns waves, critical path and bottlenecks and rejects invalid graphs. `start` registers the definition under `.omo/dag-runs`. Repeating a start for the same key and definition returns its existing state.
2. Inspect `ready`. Reserve each chosen node with `begin KEY NODE`. It returns the node's prompt, route, dependencies and attempt number. Use the actual named agy agent for `subagent_type`. Map Senpi categories to available native roles according to the work: bounded tasks to `omo-worker-low`, routine changes to `omo-worker`, difficult implementations to `omo-worker-high`, independent verification to `omo-reviewer`. For a node's `load_skills`, read each requested skill as lead and include its applicable instructions and input paths in the actual dispatch. Installed child roles inherit customizations, while explicit `load_skills` entries still need their instructions passed in the dispatch. Disclose any unavailable requested skill or model constraint. Only independent nodes with disjoint writes run concurrently.
3. Dispatch with the host's native subagent tool, then `bind KEY NODE ATTEMPT CONVERSATION` with the returned ID. If a host lacks delegation, disclose that before executing eligible nodes locally as lead. Verify the child's actual output and run its acceptance check; record `done KEY NODE ATTEMPT "observed evidence"` or `fail KEY NODE ATTEMPT "observed cause"`. The graph helper records receipts; it never launches agents by itself.
4. `status KEY` restores ready nodes, attempts, host IDs and evidence. Only completed prerequisites release a dependent. Independent siblings can continue after a failure. Reconcile an existing running attempt before redispatch. Use `retry KEY FAILED_NODE` for a new attempt. `amend FILE` accepts the same key with a revised definition when no children are running, protecting completed nodes. Use a new key to revise completed work.
5. `pause KEY REASON` holds new admissions while existing children settle. `resume KEY REASON` reopens admissions. Before recording `cancel KEY REASON`, settle actual host children. Verify the final deliverable even if every node has a completion receipt.

The [saved-graph guide](references/library.md) describes library lookup, rotated keys and placeholders. In agy start a saved graph using `node "<skill-dir>/scripts/graph.mjs" saved NAME [SUFFIX]`. An explicit suffix recovers the same logical run. An empty suffix preserves the base key.

Adapted from the pinned OmO Senpi skill. Its original references describe Senpi's eval SDK, task router, background scheduler, RPC event stream and remote child controls. Antigravity uses host dispatch and local receipt recovery while a lead session is active. The project journal has its own schema. Native Senpi viewer RPC, background scheduling, routed model selection and process-level pause or revival require Senpi.

[Source revision and compiler build](SOURCE.md)

[Original Senpi entry point](references/senpi-workflow.md)
