# How a desk gets its work into the repository

Decided 18 December 2026 (queue item 21). The desks have no GitHub credentials and will
not get any: a push-capable key in a desk box is a standing credential on the branch that
deploys the live site. A patch the platform agent applies is one gate that cannot be
skipped by accident.

So every desk instruction that ends "and push it" is a request for a patch.

## What to send

1. `git format-patch -1 HEAD` for one commit, or `git format-patch origin/main` for a
   series - one commit per file, nothing squashed.
2. Name each file `desk-<desk>-<YYYY-MM-DD>-<sha8>.patch`, where `<sha8>` is the first
   eight characters of the commit it carries. The name is how the platform agent tells
   two runs of the same desk apart.
3. In the report, one line: **the base commit the branch was cut from**, by short SHA.
   A patch cut before a fix landed silently reverts that fix when it is applied; the base
   is what makes that visible before the push instead of from a broken page afterwards.
4. Attach the patch file to the report. If a commit touches something you cannot express
   as a patch - a live page, a theme, a Blogger setting - say so in the report instead of
   putting it in the patch.

## What the platform agent does with it

- Fetches `origin/main`, runs `scripts/desk/check-patch-against-main.sh <patch>` and reads
  every line the patch would remove.
- Applies with `git am --3way`, runs the suite, pushes.
- Reports back what changed, in the desk's own commit messages, and anything the patch
  would have reverted.

## Not in a patch

Live edits to posts, themes or blog settings never travel as a patch. Those are done
through the platform's own routes and the Blogger UI by the agent that holds that slot,
because a patch cannot be verified against a served page.

## One branch per desk

Decided 18 December 2026, after the two analysts' files collided on `desk/analyst`: a merge of
main brought the games analyst's 17 December files back to their 16 December state and it had to
restore them by hand. Two desks pushing to one branch is two writers to one history.

Each desk now has its own:

| Desk | Branch |
| --- | --- |
| AI analyst | `desk/analyst-ai` |
| Games analyst | `desk/analyst-setve` |

Both were created from the `desk/analyst` tip on 18 December, so nothing was lost in the split.
`desk/analyst` is left where it is and is not a target any more. A new desk gets a new branch named
after it before it starts, not after its first collision.

## A patch can carry an older version forward

Yes, and it happened twice on 18 December. A patch is a diff against the commit it was cut from:
where main has moved on, `git am --3way` merges, and where the patch's post-image is older than
what main now holds, the merge takes the patch's older text. The Oracle draft came back with a
title main had already replaced, and an earlier SEO patch would have removed lines a later fix had
added.

Two things prevent it, both required:

1. The report names the base commit. That is what makes the risk visible before the push.
2. `scripts/desk/check-patch-against-main.sh <patch>` runs first and prints every line the patch
   would remove from main. Read it. If it removes lines a later commit added, the patch is stale:
   rebase it and cut it again rather than merging it and fixing afterwards.

## A draft is delivered when it is on main

Not when it is committed on a desk branch, and not when it is in a patch someone sent. On 18
December a settings guide existed only on the reporter's branch while a park commit landed on main,
so the piece looked delivered and was not: the next person to read main saw the park and no guide.
The patch carried it a day late. If a piece matters today, the check is `git log origin/main -- <path>`,
not a memory of having sent it.

## What drafts already exist

`docs/desk/drafts-index.json` lists every draft the app holds: id, title, status, blog, the Blogger
post id once there is one, the published URL once there is one, when it was last saved, body size
and how many sources are attached. Read it before creating a draft, so a piece that already exists
is edited rather than duplicated - a duplicate reached main on 17 December because no desk could
see the list.

It is a snapshot. `generatedAt` says when it was taken; if it is older than the piece you are about
to write, ask the platform agent to refresh it rather than assuming the list is current.

It carries no body, no sources and no tokens, and nothing about it grants a desk the ability to
write or publish. The platform agent regenerates it with `node scripts/desk/drafts-index.mjs`,
which reads the app's own list; a desk cannot run it, because running it needs the app session and
that is exactly the credential the desks do not have.
