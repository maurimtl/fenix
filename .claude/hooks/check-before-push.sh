#!/usr/bin/env bash
# PreToolUse hook on Bash: before a git push, run lint and the type-check; a failure blocks the push and shows Claude why.
set -uo pipefail
cmd=$(jq -r '.tool_input.command // ""' 2>/dev/null)
printf '%s' "$cmd" | grep -Eq '(^|[;&|[:space:]])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+push([[:space:]]|$)' || exit 0
printf '%s' "$cmd" | grep -Eq 'git[[:space:]]+-C[[:space:]]+[^[:space:]]*data' && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -x node_modules/.bin/tsc ] || exit 0
out=$( { pnpm -s lint && pnpm -s exec tsc --noEmit; } 2>&1 ) && exit 0
printf 'Push blocked: pnpm lint or pnpm exec tsc --noEmit failed. Fix these first:\n%s\n' "$out" | tail -c 8000 >&2
exit 2
