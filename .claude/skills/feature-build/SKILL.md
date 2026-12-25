---
name: feature-build
description: Build an approved plan for this document editor on its own branch, with tests, then show the result. Use after /feature-plan is approved, e.g. "/feature-build 12".
---

# Build an approved plan

1. Confirm a person approved the plan. If not, run `/feature-plan` first.
2. Run `git status`. If there are changes you did not make, ask before going on.
3. Create a branch from an up-to-date `dev`, following the `branch-workflow` skill: `<type>/<issue>-<short-name>`, or `<type>/<short-name>` when there is no issue.
4. Build only what the plan names, following `AGENTS.md`. Write tests with the code. If the plan turns out wrong, stop and explain.
5. Do not commit while building. Leave the changes in the working tree until a person approves the commit in step 8.
6. Run `vp check` and `vp test`. For Rust changes, also run `cargo fmt --check` and `cargo clippy --all-targets --locked -- -D warnings` in `src-tauri/`.
7. Read the whole diff as a reviewer. Look for ways to lose unsaved work, broken undo/redo, content dropped on save, import or export, document contents in logs, and changes outside the plan.
8. Report what changed, how each "done when" line was checked, and what a person should try by hand. Then follow the commit rule below.

## Commit rule

- Ask before any commit, push or pull request. Suggest the commit message, and do only what the person chooses. An OK to commit is not an OK to push.
- Once approved, use small Conventional Commits. If a hook fails, fix the cause; never skip the hook.
- Never merge. A person does that.
