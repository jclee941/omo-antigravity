# Reading local binary symbols

For a build you need to diagnose without its matching source, a static viewer such as Ghidra can help identify an application function or a literal from the observed stack and map it to the binary. Import the correct build, select the matching architecture and load any matching symbols. Keep the build hash and symbol provenance alongside the observation. A decompiled branch shows a possible path. Use the debugger on a reproducible input to establish which path actually ran.

Adapted for Antigravity from the OmO debugging guide.
