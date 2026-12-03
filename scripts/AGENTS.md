# Packaging, synchronization and host tests

Run these commands from the repository root in Bash.

## Change the installed payload

[install.sh](install.sh) stages an explicit file list in a temporary directory so checkout metadata and local sockets stay out of the install.
It copies only the two hook entrypoints from `hooks/`, runs strict validation on the staged directory, then installs it in the active agy profile.
When adding a package path (such as a new top-level file or localized README), update the install list and the doctor's `PACKAGED` list together. [Doctor implementation](../skills/doctor/scripts/doctor.mjs)
When adding a host component, check the expected counts and names in [smoke-test.sh](smoke-test.sh). It checks both host discovery and the installed manifest.

## Update an existing profile

Run `bash scripts/update.sh` from this checkout, or supply a checkout path as its single argument. The updater requires agy, jq and a clean tracking branch, including untracked files.
[update.sh](update.sh) fetches the configured upstream ref, rechecks the branch, revision and cleanliness, then fast-forwards before reinstalling.
An install failure can therefore leave the checkout ahead of the installed plugin. After fixing the cause, rerun the updater from the clean checkout.
Success prints the fetched revision, registered version, enabled state and installed path after checking the existing registration's enabled state and comparing manifest bytes.

## Verify a pinned upstream change

Use a clone of oh-my-openagent containing the commit in [upstream.lock.json](../upstream.lock.json). The scripts read Git objects at that revision regardless of the clone's current branch.

```bash
node scripts/check-upstream.mjs --checkout /path/to/oh-my-openagent
node scripts/sync-agents.mjs /path/to/oh-my-openagent --check
```

[check-upstream.mjs](check-upstream.mjs) compares the official skill registry, source tree IDs and native role names.
[sync-agents.mjs](sync-agents.mjs) checks the generated profile text byte for byte. Omit `--check` to regenerate the locked profiles after changing their inputs.

## Exercise the installed plugin

- `node --test scripts/upstream-integration.test.mjs` verifies upstream `omo.jsonc`, `boulder.json`, LSP fallback/socket handling, `verify-lsp` precedence and T3 Code ACP session discovery.
- `bash scripts/smoke-test.sh` installs under a temporary home, deliberately introduces drift for the doctor to detect, exercises local MCP handshakes and checks hook injection and agent discovery.
- `bash scripts/test-live.sh` uses the installed plugin in a signed-in profile. The fixture requires a corrected file, completed calls to `explore` and `omo-native-code-reviewer`, and a fresh review token in the lead's response.
- `bash scripts/test-live.sh --direct` checks the same edit and requires the trace to contain zero subagent calls.

Both [live fixtures](test-live.sh) check the final file contents and reject tool errors or denied actions. Set `OMO_AGY_TEST_MODEL` to select the model for either run.
