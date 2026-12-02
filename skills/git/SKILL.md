---
name: git
description: "Inspect local Git history, prepare scoped commits, manage worktrees, synchronize branches, and verify pushes."
---

# Git

Run Git in Antigravity's terminal with the target repository as the working directory. Read its contribution instructions, current branch, worktree state and configured remote. Bound setup to the requested operation. A history investigation ends with the matching commit and the evidence in its diff.

```sh
git status --short --branch
git log -8 --format='%h %s'
git worktree list
```

For a history question, use `git log -S'needle' -- path` for changes to the count of a string, `git log -G'regex' -- path` for matching lines changed, `git log --follow -- path` for a rename, and `git blame -L start,end -- path` for current lines. Inspect the identified patch with `git show <sha> -- path`. For a regression search, use a known good and bad revision and a deterministic predicate in an isolated worktree.

For an authorized commit, read staged and unstaged diffs, stage the named paths or hunks, then inspect `git diff --cached`. Preserve unrelated staged work. Keep each independently revertible behavior with its tests, match the repository message style, and use its configured identity and hooks.

Fetch and verify the requested base ref before branching or merging. A separate worktree on its own branch can isolate concurrent edits. A stash is shared across a repository's worktrees. When comparing branches, `git diff base...head` shows the head's changes since their merge base.

For an authorized push, check for an in-progress merge or rebase, resolve conflicts and verify the resulting HEAD. Push the explicit branch and confirm the remote branch hash with `git ls-remote --heads <remote> refs/heads/<branch>`. Follow the repository's history policy, and preserve other contributors' commits when rewriting an authorized branch. For remote PRs or CI, continue with the github skill using the verified hash.

Adapted for Antigravity from the OmO shared Git skill.

For conflict previews, fixups, reflog recovery or a protected push, see [branch operations](references/branch-operations.md). The terminal uses the local repository's actual Git configuration.
