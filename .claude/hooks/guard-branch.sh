#!/usr/bin/env sh
# Claude Code PreToolUse hook: stop an agent editing project files on `main` or `dev`, so work
# starts on its own branch. Exit 2 blocks the edit and sends the message back to the agent.
file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(JSON.parse(s).tool_input?.file_path??"")}catch{}})')

case "$file" in
  "$CLAUDE_PROJECT_DIR"/*) ;;
  *) exit 0 ;;
esac

# Ask git from the file's own folder, so a worktree inside the project uses its own branch.
dir=$(dirname "$file")
while [ ! -d "$dir" ]; do dir=$(dirname "$dir"); done
branch=$(git -C "$dir" symbolic-ref --short -q HEAD) || exit 0
git -C "$dir" check-ignore -q "$file" && exit 0

if sh "$CLAUDE_PROJECT_DIR/scripts/branch-rules.sh" protected "$branch"; then
  echo "\"$branch\" only changes by pull request. Create a branch before editing (see the branch-workflow skill), e.g. git switch -c feature/<name> dev" >&2
  exit 2
fi
