---
name: branch-workflow
description: The branch rules for this repo, with the steps to start work, open a pull request, release to production, ship a hotfix and sync main back into dev. Use whenever creating or naming a branch, choosing a pull request's base, releasing, or hotfixing, and when a branch hook or the "Branch rules" CI check fails.
---

# Branch workflow

`main` is production and `dev` is development. Both change only by pull request.

| Branch            | Starts from | Merges into | For                                                                         |
| ----------------- | ----------- | ----------- | --------------------------------------------------------------------------- |
| `<type>/<name>`   | `dev`       | `dev`       | All normal work: `feature fix chore docs refactor perf test build ci style` |
| `release/<x.y.z>` | `dev`       | `main`      | Preparing a production release                                              |
| `hotfix/<name>`   | `main`      | `main`      | An urgent production fix                                                    |

Names are lowercase, with the issue number first when there is one: `feature/12-tables`. The branch type is `feature/`, but the commit type is still `feat:`.

Ask before every commit, push, tag and pull request; an OK for one is not an OK for the next. Never merge: a person does that. Never skip a hook with `--no-verify`.

## Start work

1. Run `git status`. If there are changes you did not make, ask first.
2. `git fetch origin`, then `git switch -c <type>/<name> --no-track origin/dev`.

Already edited on `main` or `dev`? `git switch -c <type>/<name>` takes uncommitted changes along.

## Open a pull request

1. `git push -u origin HEAD`
2. `gh pr create --base dev`. Always pass `--base`, because the default may be `main`.

## Release

1. `git fetch origin`, then `git switch -c release/<x.y.z> --no-track origin/dev`.
2. Set the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, and let `cargo check` in `src-tauri/` update `Cargo.lock`. Only fixes go on this branch, no new features.
3. `gh pr create --base main`. A person merges it with a **merge commit**; squashing makes `main` and `dev` drift apart.
4. After the merge, and with a person's OK, tag `main`. The tag publishes public installers: `git fetch origin && git tag v<x.y.z> origin/main && git push origin v<x.y.z>`.
5. Sync `main` back into `dev` (below).

## Hotfix

1. `git fetch origin`, then `git switch -c hotfix/<name> --no-track origin/main`.
2. Fix it with a test, and raise the patch version as in Release step 2.
3. Continue from Release step 3.

## Sync main back into dev

Do this after every release and hotfix, or the next release can lose the fix.

1. `git fetch origin`, then `git switch -c chore/sync-main --no-track origin/main`.
2. If it conflicts with `dev`, run `git merge origin/dev` and resolve it here.
3. `gh pr create --base dev`, merged with a **merge commit**. Delete the branch afterwards so the name is free next time.

## When a check blocks you

The rules are in `scripts/branch-rules.sh`, shared by the git hooks, the Claude Code hook and CI. Follow the message; do not work around it. To change a rule, edit that script and its test together.
