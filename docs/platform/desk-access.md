# Desk access: publishing without a browser

Until 21 December the desks had no route into the pipeline. A desk could write a piece and then
had to drive a browser to publish it - and a piece published through Blogger's own editor skips
the publish gate, the ledger row, the reader beacon, the structured data and the sitemap hint.
That is how an AI Pulse piece went out on 21 December with no beacon at all, so the desk's own
checks counted as reader hits on it.

## What a desk can do

| Route | What it does |
| --- | --- |
| `POST /api/desk/stage` | Body, sources with their text, image URL, credit, title, description, keyword, labels. Holds the piece as a draft in the app. |
| `POST /api/desk/publish` | Publishes a staged draft through the same path the app uses: gate, ledger, beacon, schema, sitemap, index observation. `{"mode":"dry_run"}` runs the gate and sends nothing. |
| `POST /api/desk/update` | Updates a live page in place, keeping its URL: name it by `id` (draft id) or `url` (as the publish log records it). Same claim gate, same revision log, and the body it replaced is kept. `note` is required. `{"mode":"dry_run"}` reports without sending. |

There is no fourth route. A desk token is refused on every other route - reading drafts, changing
settings, the other blog, anything admin - and it is refused if it is presented as a session
cookie. Those refusals are tests (`tests/desk-route.test.js`), not intentions.

## Sources carry the passage, not just the link

Every source in a stage body has to carry the text it supports: more than 40 characters of the
source's own wording, which is the bar the claim gate uses before it will check a figure against a
source at all. A source under that bar is refused, and the whole stage with it:

```
400 { "error": "source_text_required",
      "message": "1 of 2 source(s) carry no text: https://... . Stage the passage each source supports ...",
      "sources": { "total": 2, "withText": 1, "withoutText": 1 },
      "missing": [{ "url": "https://...", "title": "...", "textChars": 0 }] }
```

A successful stage reports the same counts, so a caller that builds its own sources can see what
the gate will have to work with. A piece with no sources at all stages fine; it is a link with no
passage that is refused.

Why the route is strict: on 21 December a piece published through this route and then had its
first correction refused, because the record it was staged from carried no source text. The update
re-runs the claim gate against that record, and the gate said what a link cannot: "This page has no
stored sources, so the figures already on it cannot be checked." A link with a title and no passage
is the same hole one step less obvious. The refusal at stage time costs a desk a minute; the same
gap found at the first correction costs it a live page it cannot fix through the app.

What to do: paste the passage the figure, threshold or causal sentence comes from - the format
`docs/desk/drafts/README.md` already asks for - or drop the source.

## Getting a token

From an authenticated session, once per desk:

```
curl -sX POST https://blogsmith-app.vercel.app/api/desk/token \
  -H 'Content-Type: application/json' --cookie 'sid=...' \
  -d '{"blogId":"4543694613019531946"}'
```

The response carries the token, the blog it is scoped to, `scope: ["stage","publish","update"]`, and
`expiresAt` - **thirty days** from minting. Read the expiry and put it in the desk's calendar: a
desk that finds out by failing at 09:00 has found out too late.

## Holding it

In the desk's own environment, as `DESK_TOKEN`. Never in a message, never in a repo, never in a
change-log entry. The token carries the account's Google refresh token, sealed, so it can publish
to that blog with nobody at a browser - which makes it a secret of the same weight as a password.

## Using it

```
DESK_TOKEN=... node scripts/desk/publish.mjs --name steam-awards --dry-run
DESK_TOKEN=... node scripts/desk/publish.mjs --name steam-awards
```

The piece is `docs/desk/drafts/<name>.md` (front matter: title, search_description,
focus_keyword, labels, image_credit) beside `<name>.html` and `<name>.sources.json`.

## Revoking it

Rotate `SESSION_SECRET`. That revokes every desk token and every browser session at once - which
is the point: there is no per-token revocation list to forget to update, and no second secret to
keep in step.

## What it does not do

- It cannot read a draft back, list drafts, or reach another blog.
- It updates a page but never creates one: a new piece goes through stage, then publish.
- It expires. When it does, mint another from an authenticated session; there is no self-service
  renewal, by design.
