# Native process diagnostics

Identify the exact executable and build using its version, hash and debug symbol match. Start in the build environment using the same arguments and working directory as the reproduction. Inspect the crash stack with the project's debugger. A missing symbol or source map makes a line-level attribution uncertain.

For a C or C++ fixture built with debug info, start with `lldb -- ./program` or `gdb --args ./program`, set a breakpoint on the application function, run the failing path and inspect its arguments. In LLDB, `bt` and `frame variable` show the stack and locals. In GDB, use `bt`, `frame`, `info args` and `info locals`. Compare the first differing state under a known-good input. Use a debug build with the project's sanitizers to diagnose memory or concurrency defects and verify the correction.

Adapted for Antigravity from the OmO debugging guide.
