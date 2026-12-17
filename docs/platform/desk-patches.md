# Pushing a desk patch

Three desks commit to this repo. A desk branch is cut from main at a moment in time, so a
patch from it can silently revert a fix that landed after the cut. It has happened twice in
one night, both times in the standards checker: shape-8 (the lane link hard-coded to one
blog) and img-3 (a licence demanded from a publisher credit).

## The routine, before every push

```
scripts/desk/check-patch-against-main.sh <patch>
```

It applies the patch to a throwaway worktree of `origin/main`, prints the files it touches
and every line it would delete, and exits non-zero when it would remove anything. Nothing
about main is modified; the worktree is removed on exit.

- `removes: nothing` - push it.
- It lists removals - read them before pushing. They are either (a) a fix that landed after
  the branch was cut, which must be re-applied on top, or (b) a deliberate change by the
  desk, in which case say so in the commit message. Never push a revert of (a) silently.
- It says the patch does not apply - the branch is behind main in a way that needs a human;
  ask the desk for a rebased patch rather than resolving it blind.

## Also check, when the patch carries whole files

A patch that recreates a file that already exists on main (a "new file" hunk for an existing
path) replaces it wholesale. The script catches this as a large removal set. For a file like
the standards checker, that is the common shape, and it is how both reverts happened.

## What this is not

It is not a substitute for reading the patch. It answers one question - what would this
remove - because that is the question that gets missed when three desks are committing at
once.

## Credentials never leave this agent

A desk agent cannot push, and it must not try to: when the AI Pulse distribution desk could
not push on 17 December it went looking for the GitHub token in the vault. Nothing was
printed and nothing leaked, but that is a routing mistake waiting to happen. Desks commit
locally and attach the files; the one agent that publishes holds the credential and never
hands it over. If a desk asks for a token, the answer is no, and the work arrives as a patch.
