#!/usr/bin/env sh
# The branch rules (see "Branches" in AGENTS.md), shared by the git hooks, the Claude Code hook
# and CI. Exits 1 and explains when a rule is broken.
#
#   branch-rules.sh protected <branch>   succeeds when the branch only changes by pull request
#   branch-rules.sh commit <branch>      may this branch be committed to?
#   branch-rules.sh push                 may these refs be pushed? (reads git's pre-push stdin)
#   branch-rules.sh pr <base> <head>     may <head> be merged into <base>?

is_protected() {
  [ "$1" = main ] || [ "$1" = dev ]
}

is_work() {
  printf '%s\n' "$1" |
    grep -Eq '^(feature|fix|chore|docs|refactor|perf|test|build|ci|style)/[a-z0-9][a-z0-9._-]*$'
}

is_production() {
  printf '%s\n' "$1" |
    grep -Eq '^(release/[0-9]+\.[0-9]+\.[0-9]+(-[a-z0-9.]+)?|hotfix/[a-z0-9][a-z0-9._-]*)$'
}

fail() {
  printf 'branch-rules: %s\n' "$@" >&2
  exit 1
}

case "$1" in
  protected)
    is_protected "$2"
    ;;

  commit)
    # No branch name means a detached HEAD, e.g. in the middle of a rebase.
    [ -n "$2" ] || exit 0
    if is_protected "$2"; then
      fail "\"$2\" only changes by pull request." \
        "Move your changes to a new branch: git switch -c feature/<name>"
    fi
    is_work "$2" || is_production "$2" || fail "\"$2\" is not a valid branch name." \
      "Use feature/ fix/ chore/ docs/ refactor/ perf/ test/ build/ ci/ or style/ plus a lowercase name, release/<x.y.z> or hotfix/<name>." \
      "Rename it: git branch -m <type>/<name>"
    ;;

  push)
    while read -r _local_ref _local_sha remote_ref remote_sha; do
      branch=${remote_ref#refs/heads/}
      is_protected "$branch" || continue
      # An all-zero remote sha means the branch does not exist there yet, so allow creating it.
      case "$remote_sha" in
        *[!0]*) fail "do not push to \"$branch\". Push a work branch and open a pull request." ;;
      esac
    done
    ;;

  pr)
    case "$2" in
      main)
        is_production "$3" ||
          fail "\"main\" only takes release/<x.y.z> or hotfix/<name>, not \"$3\"." \
            "Change the pull request's base branch to \"dev\"."
        ;;
      dev)
        is_work "$3" || fail "\"dev\" only takes work branches such as feature/<name>, not \"$3\"." \
          "To bring a release or hotfix back, open a pull request from chore/sync-main."
        ;;
    esac
    ;;

  *)
    fail "unknown command \"$1\""
    ;;
esac
