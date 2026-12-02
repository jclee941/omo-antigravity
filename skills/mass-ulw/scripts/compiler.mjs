// packages/senpi-task/src/dag/types.ts
function isSafeDagPathSegment(value) {
  return value.length > 0 && value !== "." && value !== ".." && !value.includes("/") && !value.includes("\\") && !value.includes("\x00") && !value.includes(":");
}
var TERMINAL_DAG_RUN_STATUSES = new Set([
  "completed",
  "failed",
  "cancelled"
]);
var DAG_SETTINGS_DEFAULTS = {
  max_nodes_per_run: 64,
  max_runs_per_session: 16,
  subscriber_ring: 1000,
  heartbeat_ms: 15000,
  history_default_limit: 256,
  history_max_limit: 1000,
  retention_days: 7,
  max_prompt_bytes: 262144
};

// packages/senpi-task/src/dag/graph.ts
var DAG_COMPILE_ERROR_CODES = [
  "invalid_node_id",
  "duplicate_node_id",
  "unknown_dependency",
  "self_dependency",
  "cycle",
  "node_count_exceeded",
  "prompt_bytes_exceeded",
  "dependency_fanout_exceeded",
  "empty_graph"
];
var EMPTY_AT = "1970-01-01T00:00:00.000Z";
var byId = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function compareSequences(a, b) {
  if (a.length !== b.length) {
    return b.length - a.length;
  }
  for (let index = 0;index < a.length; index += 1) {
    const compared = byId(a[index], b[index]);
    if (compared !== 0) {
      return compared;
    }
  }
  return 0;
}
function routeOf(input) {
  return input.category !== undefined ? { kind: "category", category: input.category } : {
    kind: "agent",
    agent: input.subagent_type.trim(),
    ...input.model === undefined ? {} : { model: input.model }
  };
}
function failure(errors, at) {
  const diagnostics = errors.map((error) => {
    const [nodeId] = error.nodeIds;
    return error.nodeIds.length === 1 && nodeId !== undefined ? { kind: "node_flag", nodeId, message: error.message, at } : { kind: "run_flag", message: error.message, at };
  });
  return { ok: false, nodes: [], edges: [], waves: [], criticalPath: [], bottlenecks: [], diagnostics, errors };
}
function findCycles(ids, dependencies) {
  const remaining = new Set(ids);
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of [...remaining]) {
      const deps = dependencies.get(id) ?? [];
      if (deps.every((dep) => !remaining.has(dep))) {
        remaining.delete(id);
        changed = true;
      }
    }
  }
  const cycles = [];
  const consumed = new Set;
  for (const start of [...remaining].sort(byId)) {
    if (consumed.has(start)) {
      continue;
    }
    const path = [start];
    const seen = new Map([[start, 0]]);
    let current = start;
    for (;; ) {
      const next = (dependencies.get(current) ?? []).filter((dep) => remaining.has(dep)).sort(byId)[0];
      if (next === undefined) {
        break;
      }
      const seenAt = seen.get(next);
      if (seenAt !== undefined) {
        const members = path.slice(seenAt);
        for (const member of members) {
          consumed.add(member);
        }
        const ordered = [members[0], ...members.slice(1).reverse()];
        cycles.push([...ordered, ordered[0]]);
        break;
      }
      seen.set(next, path.length);
      path.push(next);
      current = next;
    }
  }
  return cycles;
}
function compileDag(definition, options) {
  const at = options?.at ?? EMPTY_AT;
  const settings = { ...DAG_SETTINGS_DEFAULTS, ...options?.settings };
  const errors = [];
  if (definition.nodes.length === 0) {
    errors.push({
      code: "empty_graph",
      message: "dag has no nodes; a run needs at least one node",
      nodeIds: []
    });
  }
  if (definition.nodes.length > settings.max_nodes_per_run) {
    errors.push({
      code: "node_count_exceeded",
      message: `dag has ${definition.nodes.length} nodes, exceeding max_nodes_per_run ${settings.max_nodes_per_run}`,
      nodeIds: []
    });
  }
  const declarationIndex = new Map;
  const seenIds = new Set;
  const duplicates = [];
  for (const [index, input] of definition.nodes.entries()) {
    const id = input.id;
    if (!isSafeDagPathSegment(input.id)) {
      errors.push({
        code: "invalid_node_id",
        message: `node id ${JSON.stringify(input.id)} must not be empty, "." or "..", and must not contain "/", "\\", ":" or a NUL byte`,
        nodeIds: [id]
      });
      continue;
    }
    if (seenIds.has(input.id)) {
      if (!duplicates.includes(id)) {
        duplicates.push(id);
      }
      continue;
    }
    seenIds.add(input.id);
    declarationIndex.set(id, index);
  }
  for (const duplicate of duplicates) {
    errors.push({
      code: "duplicate_node_id",
      message: `duplicate node id "${duplicate}"`,
      nodeIds: [duplicate]
    });
  }
  for (const input of definition.nodes) {
    const id = input.id;
    const bytes = Buffer.byteLength(input.prompt, "utf8");
    if (bytes > settings.max_prompt_bytes) {
      errors.push({
        code: "prompt_bytes_exceeded",
        message: `node "${id}" prompt is ${bytes} bytes, exceeding max_prompt_bytes ${settings.max_prompt_bytes}`,
        nodeIds: [id]
      });
    }
    const deps = input.dependsOn ?? [];
    if (deps.length > settings.max_nodes_per_run) {
      errors.push({
        code: "dependency_fanout_exceeded",
        message: `node "${id}" depends on ${deps.length} nodes, exceeding max_nodes_per_run ${settings.max_nodes_per_run}`,
        nodeIds: [id]
      });
    }
    for (const dep of deps) {
      if (dep === input.id) {
        errors.push({ code: "self_dependency", message: `node "${id}" depends on itself`, nodeIds: [id] });
        continue;
      }
      if (!seenIds.has(dep)) {
        errors.push({
          code: "unknown_dependency",
          message: `node "${id}" depends on unknown node "${dep}"`,
          nodeIds: [id, dep]
        });
      }
    }
  }
  const uniqueInputs = definition.nodes.filter((input) => declarationIndex.get(input.id) !== undefined);
  const ids = uniqueInputs.map((input) => input.id);
  const dependencies = new Map;
  for (const input of uniqueInputs) {
    const id = input.id;
    const deps = (input.dependsOn ?? []).filter((dep) => dep !== input.id && seenIds.has(dep));
    dependencies.set(id, [...new Set(deps)]);
  }
  if (errors.length === 0) {
    for (const cycle of findCycles(ids, dependencies)) {
      errors.push({
        code: "cycle",
        message: `dependency cycle detected: ${cycle.join(" -> ")}`,
        nodeIds: cycle
      });
    }
  }
  if (errors.length > 0) {
    return failure(errors, at);
  }
  const nodes = uniqueInputs.map((input) => {
    const id = input.id;
    return {
      id,
      ...input.label === undefined ? {} : { label: input.label },
      prompt: input.prompt,
      route: routeOf(input),
      dependsOn: dependencies.get(id) ?? [],
      state: "pending",
      attempt: 0,
      createdAt: at
    };
  });
  const edges = [];
  for (const node of nodes) {
    for (const dep of node.dependsOn) {
      edges.push({ from: dep, to: node.id });
    }
  }
  edges.sort((a, b) => {
    const byTo = (declarationIndex.get(a.to) ?? 0) - (declarationIndex.get(b.to) ?? 0);
    return byTo !== 0 ? byTo : (declarationIndex.get(a.from) ?? 0) - (declarationIndex.get(b.from) ?? 0);
  });
  const depth = new Map;
  const resolveDepth = (id) => {
    const known = depth.get(id);
    if (known !== undefined) {
      return known;
    }
    const deps = dependencies.get(id) ?? [];
    const value = deps.length === 0 ? 0 : 1 + Math.max(...deps.map(resolveDepth));
    depth.set(id, value);
    return value;
  };
  for (const id of ids) {
    resolveDepth(id);
  }
  const waveIndexes = [...new Set(ids.map((id) => depth.get(id) ?? 0))].sort((a, b) => a - b);
  const waves = waveIndexes.map((index) => ({
    index,
    nodeIds: ids.filter((id) => depth.get(id) === index).sort((a, b) => {
      const declared = (declarationIndex.get(a) ?? 0) - (declarationIndex.get(b) ?? 0);
      return declared !== 0 ? declared : byId(a, b);
    })
  }));
  const dependents = new Map(ids.map((id) => [id, []]));
  for (const edge of edges) {
    dependents.get(edge.from)?.push(edge.to);
  }
  const longest = new Map;
  const resolveLongest = (id) => {
    const known = longest.get(id);
    if (known !== undefined) {
      return known;
    }
    const successors = [...dependents.get(id) ?? []].sort(byId);
    let best = [];
    for (const successor of successors) {
      const candidate = resolveLongest(successor);
      if (best.length === 0 || compareSequences(candidate, best) < 0) {
        best = candidate;
      }
    }
    const path = [id, ...best];
    longest.set(id, path);
    return path;
  };
  let criticalPath = [];
  for (const id of [...ids].sort(byId)) {
    const candidate = resolveLongest(id);
    if (criticalPath.length === 0 || compareSequences(candidate, criticalPath) < 0) {
      criticalPath = candidate;
    }
  }
  const descendants = new Map;
  const resolveDescendants = (id) => {
    const known = descendants.get(id);
    if (known !== undefined) {
      return known;
    }
    const collected = new Set;
    for (const successor of dependents.get(id) ?? []) {
      collected.add(successor);
      for (const transitive of resolveDescendants(successor)) {
        collected.add(transitive);
      }
    }
    descendants.set(id, collected);
    return collected;
  };
  const bottlenecks = ids.map((id) => ({ nodeId: id, blockedCount: resolveDescendants(id).size })).sort((a, b) => b.blockedCount !== a.blockedCount ? b.blockedCount - a.blockedCount : byId(a.nodeId, b.nodeId));
  return { ok: true, nodes, edges, waves, criticalPath, bottlenecks, diagnostics: [], errors: [] };
}
export {
  DAG_COMPILE_ERROR_CODES,
  compileDag
};
