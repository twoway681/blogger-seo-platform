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
