# Cleanup and final check

Use the investigation journal to remove only the temporary scripts, tracing, breakpoints and test processes you created. Undo instrumentation by its individual hunk when the file has other edits. Restore any configuration you changed to its recorded starting value. Check the final working diff against the intended fix.

Repeat the reproduction with debugging disabled to catch changes caused by timing, logging or instrumentation. Record the original failure, causal observation, final behavior and any remaining uncertainty.

Adapted for Antigravity from the OmO debugging guide.
