# Capture and judge the real surface

For responsive work, the standard matrix covers CSS viewport changes. For a mobile device contract also emulate its device scale, touch and viewport metadata, then capture scrollable content at both ends. For a wide shell include its largest supported size. With a task-owned agent-browser session or Antigravity's native subagent, inspect the effective viewport, device pixel ratio, touch points, color scheme and motion preference. Use a fresh session when switching from mobile emulation back to desktop. Check CSS overflow alongside an actual screenshot.

On an interactive change, capture resting, focused, pressed/open, loading or failed, and settled states that can expose a regression. Record one normal and one reduced-motion sequence with an interrupted transition where appropriate. For a pixel comparison, align viewport, theme, scroll, data, zoom and font readiness before interpreting the image-diff result. For reference work check geometry and navigation hierarchy, image crops, type and line breaks, component states and responsive reflow. Rebuild the changed state from the UI before each new capture.

A TUI needs a terminal emulator at the expected columns and rows. With tmux, create a separate server and session for the task, then preserve its actual pane. These commands use an existing running application from that task-owned session.

```bash
tmux -L "$session" capture-pane -p -t qa:0.0 > "$output/frame.txt"
tmux -L "$session" capture-pane -e -p -t qa:0.0 > "$output/colored-frame.txt"
tmux -L "$session" display-message -p -t qa:0.0 '#{pane_width}x#{pane_height}'
node "$skill/scripts/visual-qa.mjs" tui-check "$output/frame.txt" --cols 80
```

Repeat at the documented narrow width. Examine selection, focus, line wrapping, double-width glyphs, combining marks, truncation and color. A cell-width calculation is evidence about the exported text. Use a rendered terminal screenshot to judge the actual font, color or appearance.

For multi-page output, inspect a numbered image of every rendered page, note the specific page for each defect, and verify page count and reading order against the requested output. For before/after review, give each screenshot the same route and dimensions in separate directories. Open the image pairs before reporting a visual result. Provide paths, exact observations, and the unresolved issue forcing any revision.
