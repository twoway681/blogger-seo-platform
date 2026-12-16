# Drafts in, blocked or cleared out

One file per piece, `<slug>.md` (or `.html` if it was built in the editor), plus a
`<slug>.sources.json` beside it:

```json
[{ "url": "https://...", "title": "Outlet, headline, date", "text": "the passage that carries the figure, pasted" }]
```

The draft note at the top carries `subject:` (what the piece is about) and `image_subject:`
(what the picture actually shows), because the image rule is blocking and a machine can
only check the second against the first.

Run `node scripts/desk/standards-check.cjs` from the repo root. Exit 1 means blocked.
Read `docs/desk/standards.md` before writing anything here: it is the bar, and section 4
is the part no script can do for you.
