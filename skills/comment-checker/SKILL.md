---
name: comment-checker
description: Address comment-checker feedback from an Antigravity edit and distinguish useful intent from redundant comments.
---

# Comment checker

The edit hook passes new content or replacements to the installed `comment-checker check` executable. On a flagged edit its feedback arrives before the next model invocation. If there is no executable, the checker is inactive. In that case the doctor skill can report the missing dependency.

Read the flagged lines and the surrounding code. Remove newly added comments that merely restate a line. Keep a comment when it documents a real constraint, invariant, compatibility reason or surprising decision. Preserve licenses, meaningful API documentation and user-authored explanations. Recheck the edit and report the substantive change or reason for retaining it.
