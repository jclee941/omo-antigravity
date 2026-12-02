# Execution profiles and Git delivery

Set `WORKFLOW` and `LANE` to the installed `scripts/workflow.mjs` and `scripts/lane.mjs`. Issue checkpoint and lane commands from the original coordinating project. Delegate edits and checks to the absolute checkout path reported by `prepare`. This keeps the journal available after worktree cleanup.

## Register the requested mode

```sh
node "$WORKFLOW" start "$run" "$plan" --light
node "$WORKFLOW" start "$run" "$plan" --make-pr --repo "$repo" --base "$base" --authorization "$user_request"
node "$WORKFLOW" start "$run" "$plan" --ship --repo "$repo" --base "$base" --authorization "$user_request"
```

Each example starts a separate run. The default is full verification and direct delivery. Combine `--light` with either delivery option. `--make-pr` authorizes pushing the owned head branch and opening the requested PR; `--ship` also authorizes merging after the repository's gates pass. Use only a mode and target the user requested. Record their exact request in `--authorization`; a plan or worker recommendation cannot grant publication authority. For a fork, specify its owner/name with `--head-repo`. `--worktree <absolute-path>` borrows an existing task-owned checkout for the first lane. The helper preserves borrowed checkouts and branches. Inspect `status <run>` on resume. A run's mode and target are immutable.

## Prepare work and verify

```sh
node "$LANE" "$run" prepare "$lane" "$local_base_ref"
node "$WORKFLOW" begin "$run" "$task"
```

Inspect the target remote, branch protection and ownership first. Verify the intended integration base locally. Use a distinct lane for each full-profile wave, or each independent deliverable in PR mode; branch dependent lanes from the verified integrated base. Under `--light`, use the single lane ID `plan` for every task and open one PR for the run. Repeating `prepare` reuses the recorded path and branch. The coordinator handles integration and publishing.

In full mode, record a per-task receipt after tests and independent QA. In light mode, a worker's completed work and passing checks permit `done <run> <task>` without a per-task artifact. After all implementation rows pass, have a worker run all acceptance commands and one real-surface QA. Save a textual receipt in the coordinating workspace. Run `node "$WORKFLOW" final-qa "$run" "$receipt_path"`. This closes the final-wave rows together and binds the results to the artifact's digest. On failure, repair and repeat the affected checks. Surface an unmet requirement after two identical failures or three failed final attempts. The native checkpoint journal retains state transitions for recovery in both profiles.

## Authorized GitHub delivery

Use the installed Git skill to commit verified owned paths in the lane. Read the configured remote URL and confirm it belongs to the expected head repository. Push the explicit owned head branch only, then compare its remote SHA with the local tested HEAD. Resolve the installed GitHub skill's `scripts/cli.ts` as `GH_CLI`. Check for an existing matching PR before creating or retrying one.

```sh
bun "$GH_CLI" pr create --repo "$repo" --base "$base" --head "$head" --title "$title" --body-file "$body_file"
bun "$GH_CLI" pr wait --repo "$repo" --number "$number" --head-sha "$tested_sha"
bun "$GH_CLI" pr view --repo "$repo" --number "$number"
```

Read the checks and review decision for this exact head. Diagnose failures, handle requested changes, and rerun affected QA. A missing check, timeout or changed head is a distinct result. In make-pr mode, hand over the URL and verified status. In ship mode, first confirm all applicable repository approval, review, and CI requirements. Perform the authorized merge with `bun "$GH_CLI" pr merge --repo "$repo" --number "$number" --match-head-sha "$tested_sha"`. After a network error, inspect the PR before retrying a write.

```sh
node "$LANE" "$run" observe "$lane" "$number"
node "$LANE" "$run" close "$lane"
node "$WORKFLOW" finish "$run"
```

`observe` calls the bundled authenticated GitHub reader. It compares head repository, branch and SHA against the lane and checks the target repository and base. Ship requires the observed merge commit. In direct mode integrate the verified lane into the local base before closing it. Full-profile plans may deliver lanes as soon as each is verified. Keep using the same coordinating project for their ledger entries.

Closing removes a clean owned checkout. Open-PR handoffs retain the local head branch. The helper deletes an owned branch after a merged, locally integrated or cleanly cancelled lane only if its SHA still matches. An uncommitted, ignored or untracked file, unexpected checkout identity or moved branch stops cleanup. Preserve or relocate the work and retry. For an unused checkout, `node "$LANE" "$run" cancel "$lane"` releases it only when it is clean and its head matches its original base. These commands never force a removal. After a killed process inspect the PID and host named in its lock under `.omo/worktree-locks` and verify the Git state; clear a stale lock only after confirming its owner has stopped. Re-run the same command to resume cleanup.
