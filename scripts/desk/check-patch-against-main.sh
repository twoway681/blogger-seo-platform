#!/bin/sh
# What would this desk patch remove from main?
#
#   scripts/desk/check-patch-against-main.sh <patch> [base-ref]
#
# A desk branch that was cut before a fix landed silently reverts it when its patch is
# applied. That has happened twice: once to shape-8 in the standards checker, once to
# img-3. This applies the patch to a throwaway worktree of main and prints every line it
# would delete, so the revert is visible before the push rather than from a blocked draft
# the next morning.
#
# Exit 1 when the patch would remove lines from a file that exists on main, so it can gate
# a push; exit 0 when it only adds.
set -eu
patch=${1:?usage: check-patch-against-main.sh <patch> [base-ref]}
base=${2:-origin/main}
work=$(mktemp -d)
cleanup() { git worktree remove --force "$work" >/dev/null 2>&1 || rm -rf "$work"; }
trap cleanup EXIT

git worktree add -q --detach "$work" "$base"
cd "$work"
if ! git apply -3 "$patch" 2>/tmp/patchcheck.err; then
  echo "PATCH DOES NOT APPLY to $base:"; sed -n 1,20p /tmp/patchcheck.err; exit 2
fi
git add -A >/dev/null 2>&1 || true
echo "files touched:"
git diff --cached --stat | sed 's/^/  /'
removed=$(git diff --cached -U0 | grep -E '^-' | grep -vE '^---' | sed 's/^-//' | grep -vE '^[[:space:]]*$' || true)
if [ -z "$removed" ]; then
  echo "removes: nothing"
  exit 0
fi
echo
echo "WOULD REMOVE from files on $base:"
printf '%s\n' "$removed" | sed 's/^/  - /' | head -40
count=$(printf '%s\n' "$removed" | wc -l | tr -d ' ')
echo "  ($count line(s) removed)"
exit 1
