---
name: data-scientist
description: "Query and summarize CSV, Parquet, JSON or NDJSON data using DuckDB and Polars, or build an inspected chart from the result."
---

# Data scientist

Identify the unit of observation, columns needed, time zone and grouping before joining or aggregating. Check row counts, nulls and duplicate keys, and compare totals before and after a join. Choose the engine and placement using the [placement guide](references/placement.md). Push filters and aggregation to the source for large or remote data.

In the examples, replace `<skill-dir>` with the absolute directory of this loaded SKILL.md. Send each command with the resolved path directly as a single terminal invocation. A shell assignment or chained command changes how Antigravity matches command permissions. With uv and Python 3.11+ the helper resolves its declared dependencies in a script environment. A prepared interpreter containing those dependencies can also run the file directly.

```sh
uv run --script "<skill-dir>/scripts/quick-query.py" sales.csv --describe
uv run --script "<skill-dir>/scripts/quick-query.py" sales.csv 'SELECT region, sum(amount) AS total FROM data GROUP BY region ORDER BY total DESC LIMIT 10'
uv run --script "<skill-dir>/scripts/quick-query.py" events.parquet --filter 'duration_ms > 500'
```

The SQL input sees a DuckDB view named `data`. SQL works for grouped measurements, joins and window functions. Put a limit or aggregate in the query when printing potentially large results. The Polars filter and describe modes read the file into memory and suit small inputs. For larger frames, use a lazy scan with projection and predicate pushdown and collect only the final aggregate. For a simple CSV count or total on an offline machine, Python's standard `csv.DictReader` can stream the rows.

Keep repeated queries in the same script or in an available persistent interpreter. The [execution recipes](references/execution-surfaces.md) cover independent Bun and Python processes and optional persistent kernels, and the [Polars guide](references/polars-lane.md) covers lazy scans and Arrow handoff. The [uv setup guide](references/uv-setup.md) and platform scripts support a requested installation. The optional dependency scripts install DuckDB's Node package or a Python Polars/Arrow pair into a user cache. Antigravity's standard terminal runs the one-shot recipes. A resident kernel must be supplied separately.

Report the result, number of observations and material caveats needed to interpret it. For a requested chart, select the encoding using [visualization](references/visualization.md), write the artifact and open the rendered result to check units, labels and legibility.

Adapted for Antigravity from the OmO shared data-scientist skill.
