#!/usr/bin/env sh
# Claude Code PostToolUse hook: lint each file an agent edits, so design-system and type errors
# are fixed in the same turn instead of at commit time. Exit 2 sends the output back to the agent.
file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(JSON.parse(s).tool_input?.file_path??"")}catch{}})')

case "$file" in
  "$CLAUDE_PROJECT_DIR"/src/*.ts | "$CLAUDE_PROJECT_DIR"/src/*.tsx | "$CLAUDE_PROJECT_DIR"/lint/*.js) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0

cd "$CLAUDE_PROJECT_DIR" || exit 0
if ! output=$(vp lint "$file" 2>&1); then
  printf '%s\n\nFix these before moving on (rules: "Design System" in AGENTS.md).\n' "$output" >&2
  exit 2
fi
