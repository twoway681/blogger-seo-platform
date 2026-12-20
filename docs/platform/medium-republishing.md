# Republishing to Medium

Medium is a syndication surface for a piece that already exists on the blog. The blog is the
original: every Medium copy carries a canonical link back to the blog post, so Google credits
the blog rather than seeing two copies of the same article.

## Tables do not survive

Medium has no table support at all - not in its editor, not in its import. A table pasted or
imported into a Medium draft becomes a list. That is formatting, not content: the figures and
their order are kept, the row and column structure is not.

This matters for us because our publishing standard requires real `<table>` elements on the
blog (a table written as pipe text inside a paragraph was a defect we fixed on 20 December).
So a piece that is correct on the blog will still arrive on Medium as a list, and there is
nothing to fix on our side. Do not rewrite a table as prose to make it survive Medium, and do
not drop the table from the blog version.

What to do instead: leave the blog as it is, and let the Medium copy carry the same numbers as
a list. If a table's meaning depends on its columns (a comparison across two arms, say), check
that the list still reads correctly and add the column name to each row's line if it does not.

## Checklist before a Medium copy goes out

1. The blog post is live first. Medium is never the first publication.
2. Canonical points at the blog URL - not at the Medium URL.
3. The byline and the publication name match the blog's.
4. Every figure in the Medium copy matches the blog's, and the table has become a list with the
   same figures in the same order.
5. Sources at the end travel with the piece; Medium strips some link formatting, so check that
   the source links are still links.

## Evidence

- Medium's own editor help documents no table support; a table becomes a list, figures and
  order preserved, formatting only. Reported by Main on 20 December 2026 after the first AI
  Pulse post went out on Medium under Gsh's account with a seven-row list in place of its table.
