# Desk access: publishing without a browser

Until 21 December the desks had no route into the pipeline. A desk could write a piece and then
had to drive a browser to publish it - and a piece published through Blogger's own editor skips
the publish gate, the ledger row, the reader beacon, the structured data and the sitemap hint.
That is how an AI Pulse piece went out on 21 December with no beacon at all, so the desk's own
checks counted as reader hits on it.

## What a desk can do

| Route | What it does |
| --- | --- |
| `POST /api/desk/stage` | Body, sources, image URL, credit, title, description, keyword, labels. Holds the piece as a draft in the app. |
| `POST /api/desk/publish` | Publishes a staged draft through the same path the app uses: gate, ledger, beacon, schema, sitemap, index observation. `{"mode":"dry_run"}` runs the gate and sends nothing. |

There is no third route. A desk token is refused on every other route - reading drafts, changing
settings, the other blog, anything admin - and it is refused if it is presented as a session
cookie. Those refusals are tests (`tests/desk-route.test.js`), not intentions.

## Getting a token

From an authenticated session, once per desk:

```
curl -sX POST https://blogsmith-app.vercel.app/api/desk/token \
  -H 'Content-Type: application/json' --cookie 'sid=...' \
  -d '{"blogId":"4543694613019531946"}'
```

The response carries the token, the blog it is scoped to, `scope: ["stage","publish"]`, and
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

- It cannot update a live post in place. Re-saving a published page still needs a session.
- It cannot read a draft back, list drafts, or reach another blog.
- It expires. When it does, mint another from an authenticated session; there is no self-service
  renewal, by design.
