# Branch synchronization and recovery

Record the current branch, upstream and clean or dirty state before choosing a base. Fetch the exact remote ref, then verify its commit with `git rev-parse --verify 'origin/main^{commit}'`, substituting the repository's actual base. For a published branch follow the repository's merge policy and the user's instructions about rewriting.

When integrating the base, preview with `git merge-tree --write-tree --name-only HEAD origin/main` if the installed Git supports it. A nonzero exit can mean conflicts. If an authorized merge or rebase stops, list unmerged paths with `git diff --name-only --diff-filter=U`. Read both changes, resolve the intended behavior and regenerate lockfiles from the resolved input. Stage the resolved paths, continue the operation and run the relevant tests.

A fixup for an unpublished revision can use `git commit --fixup=<commit>` and an authorized interactive autosquash. Use the appropriate abort command when an in-progress operation must be rolled back. Use `git reflog` to locate a previously recorded tip. A protected or shared branch requires coordination before any history rewrite. For an authorized rewrite of the user's own published branch, use an explicit lease for the previously observed remote head. Verify the pushed SHA through the remote.

Adapted for Antigravity from the OmO Git skill.
