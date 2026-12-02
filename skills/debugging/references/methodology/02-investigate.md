# Distinguish hypotheses

List the competing causes that explain the current observation. For each, identify an observation that would disprove it, its owner and the cheapest way to measure it. If two causes predict the same trace, move the probe earlier until their predictions differ.

For a cross-process issue, align timestamps and request IDs and inspect both ends of the boundary. For an async operation, observe subscription, completion and cancellation. For value corruption, compare the last correct value with the first incorrect one. Narrow with a conditional breakpoint or short targeted trace. Record the command, fixture, frame, value and version.

If native delegation is available, hand independent read-only investigations to named agents. Keep reproduction and edits with one owner. Revise the hypothesis set when a complete round fails.

Adapted for Antigravity from the OmO debugging guide.
