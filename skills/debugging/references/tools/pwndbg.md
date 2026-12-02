# Reading native stack frames

If the project's GDB installation already uses Pwndbg, its context view can show registers, nearby source and the backtrace together at a breakpoint. Use the build's debug symbols, record the selected thread and frame, and inspect named source variables. Save the location and observed values needed to compare the same input across builds. Standard GDB or LLDB commands in the native runtime guide provide the same source-level debugging workflow.

Adapted for Antigravity from the OmO debugging guide.
