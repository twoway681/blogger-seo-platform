# Blogsmith — the SEO studio for Blogger

A web platform that gives free `.blogspot.com` creators the on-page SEO tooling Blogger
lacks: a distraction-free editor with a **real-time SEO checklist**, **automatic image
compression with responsive tag injection**, **JSON-LD Article schema + canonical
injection**, and **one-click publishing through the Blogger API v3** (publish now,
save as Blogger draft, or schedule).

Built from the 6-page blueprint "Blogger SEO & Automated Publishing Platform".
This repository implements **Phase 1 (Core MVP)** of the blueprint's roadmap.

## Quick start

```bash
npm install
npm run build        # bundles the TipTap editor -> client/bundle.js
npm start            # http://localhost:3000
```

With no Google credentials configured the app runs in **demo mode**: sign-in is an
instant offline flow against a **simulated Blogger** (two fake `.blogspot.com` blogs),
and "publishing" exercises the full pipeline and stores the exact API payload for
review — nothing touches a real blog and nothing costs anything.

Run the test suite (SEO engine, payload composition, sanitizer, image pipeline,
draft storage on both drivers, claim check, full API flow, and the desk's standards
runner):

```bash
npm test
```

A fresh checkout has no `node_modules`, and every test file that touches the server fails
with `MODULE_NOT_FOUND` until you run `npm install`. `npm test` now stops with that
sentence instead of seventeen red files.

## Connecting a real Blogger account (Google OAuth 2.0)

Free, no spend. You need your own Google Cloud OAuth client:

1. [Google Cloud Console](https://console.cloud.google.com/) → create a project (free).
2. **APIs & Services → Library**: enable **Blogger API v3** and **Google Search Console API**.
3. **OAuth consent screen**: External, fill in app name + your email. The app stays in
   "Testing" mode, which is fine — add your own Gmail under **Test users**.
4. **Credentials → Create Credentials → OAuth client ID → Web application** with
   authorized redirect URI: `http://localhost:3000/auth/google/callback`
5. Copy `.env.example` to `.env` and set:

   ```
   PROVIDER=google
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

6. Restart. "Connect Google Blogger" now runs the real consent flow with the scopes
   `blogger` (read/write) and `webmasters.readonly` (Search Console, used in Phase 2).

7. Optional but recommended - Bing URL submission (no Google Cloud work needed):

   ```
   BING_API_KEY=...   # bing.com/webmasters > Settings > API Access > API Key
   ```

   See `docs/bing-url-submission.md`. Bing is the one engine that accepts a
   "crawl this new post" call for a Blogger blog; Google has no such API.

### Publishing safety gate

Real API calls are additionally gated:

```
PUBLISH_MODE=dry_run   # default: build + validate + store the exact payload, never send
PUBLISH_MODE=live      # actually POST/PUT to the Blogger API
```

Even with Google credentials, `dry_run` means **nothing is sent to Blogger** — the
composed payload is stored and viewable in the editor via **View payload**.

### Pre-publish claim check

Every publish, schedule and batch publish runs a claim check before anything is sent
to Blogger. It exists because one published post got three things wrong: it derived a
price ratio instead of copying the vendor's numbers, it stated a threshold with the
wrong trigger, and it welded two separate findings into a causal claim neither source
made.

| Failure mode | What the check does |
| --- | --- |
| Computed figures | A number must appear in a cited source. A percentage or ratio that matches arithmetic on other figures, or that reads as a calculation ("58 percent of its old cost", "2.5x faster"), is **blocked** as derived. |
| Thresholds | A limit ("under 500 words", "more than 272,000 tokens") must name what triggers it: a when/if/once/after clause, or the plan or tier it belongs to. With source text the trigger must also match the source's own wording; a different trigger is **blocked** and both quotes are shown. |
| Causal joins | A sentence that joins findings ("because", "which means", "both are", "the same arithmetic") is **blocked** when it cites two different sources, or when no cited source states the join. The source's two separate sentences are shown beside it. |

A blocked claim returns HTTP 409 `claims_blocked` with the full check, and the editor
lists every finding. Without source text, figures are **flagged** — counted, shown in
the panel and stored with the publish record — rather than passed silently.

Sources travel with the post: `PUT /api/posts/:id` with
`sources: [{ url, title, text }]`, or `sources` on any publish request. `text` is the
pasted passage the figure has to appear in; a link alone proves the citation exists,
not that the number is in it. A "Sources" section at the end of a post also declares
citations, but without text those links can only be checked for presence.

Publishing anyway takes a written reason, which is stored with the post:

```json
POST /api/publish-now
{ "mode": "publish", "sources": [{ "url": "https://...", "title": "...", "text": "..." }],
  "claimReview": { "acknowledged": true, "note": "Vendor confirmed the figure; source is behind a login." } }
```

The reason and the overridden findings go into `posts.claims_json` and the payload
record, so a deliberate exception stays on the record.

`POST /api/claims/check { title, html, sources }` runs the same check for the editor
panel. It is structural and deterministic: it compares figures, trigger phrases and
citations, and it flags a claim it cannot verify instead of approving it. It does not
read for meaning.

## What the MVP does (Phase 1 checklist)

| Blueprint requirement | Implementation |
| --- | --- |
| Google OAuth 2.0 login, Blogger API v3 + Search Console scopes | `server/blogger/googleClient.js` (plain `fetch`, offline-refresh tokens, auto refresh) |
| Clean rich-text editor | TipTap v3 (H2/H3/H4, lists, quotes, links, images), bundled with esbuild — no runtime CDN |
| Real-time on-page SEO checklist | `server/seo/analyzer.js` — title length, focus-keyword placement (title/intro/H2/meta), keyword density, search-description length, word count, single-H1 guard, H2 usage, image alt/srcset/lazy checks, internal/external links, Flesch readability, plus **AI-search (GEO) checks**: answer-first opening (25-90 word self-contained summary AI engines can quote), question-style headings (matches how people ask AI engines), and a freshness signal (current year / "updated" note). FAQ/HowTo schema is deliberately not generated - Google retired those rich results for most sites. All checks roll into a 0-100 score |
| Auto image compression + CDN hosting + responsive `<img>` injection | `server/images/pipeline.js` — sharp → WebP at 480/800/1200/1600w, `srcset`/`sizes`, `loading="lazy"`, escaped alt text; storage driver abstraction (`server/images/storage.js`) |
| JSON-LD Article schema on publish | `server/seo/schema.js` — headline, description, image, author, publisher, dates, wordCount, mainEntityOfPage |
| Canonical tag injection | `<link rel="canonical">` embedded in the payload + JSON-LD `mainEntityOfPage` (see caveat below) |
| Drafts & scheduling | `isDraft=true` for Blogger drafts; future ISO timestamp in `published` for scheduling |

### The `?m=1` duplicate-URL caveat (from the blueprint)

Blogger's own templates already emit a proper `<link rel="canonical">` in `<head>`
pointing at the post URL, which is what actually resolves the `?m=1` mobile duplication
in Search Console for standard themes. The payload-embedded canonical we add is a
belt-and-braces hint; Google's John Mueller has confirmed body-embedded canonicals are
weak signals. The durable fix for broken themes is a clean template — that's Phase 2's
template library.

## Architecture

```
client/            TipTap SPA (dashboard, editor + live SEO sidebar, publish bar)
server/
  index.js         Express 5 app, sessions (httpOnly cookie), static hosting
  routes/auth.js   OAuth start/callback/logout (+ fake round-trip in demo mode)
  routes/api.js    blogs, drafts, /seo/analyze, /images, /posts/:id/publish, payload audit
  posts/repo.js    draft storage (one JSON object per draft in the object store)
  storage/        objects.js - object store: Vercel Blob | local disk
  blogger/         provider switch: googleClient.js (real) | fakeProvider.js (offline)
  seo/             analyzer.js, schema.js, compose.js (sanitize + normalize + payload build)
  images/          pipeline.js (sharp), storage.js (image CDN: Vercel Blob | local disk | R2 stub)
data/              node:sqlite database (users, sessions, blogs, search_console, indexing, images)
data/objects/      drafts, when no Blob store is connected (local development only)
public/uploads/    image variants, when no Blob store is connected (local development only)
```

Deliberate stack simplifications vs. the blueprint's "recommended" column, all
reversible: no Next.js (plain SPA + Express ships the MVP sooner), node:sqlite instead
of Postgres, no job queue yet (scheduling is delegated to Blogger's own future-publish).

## Where drafts and images live (serverless-safe storage)

A serverless host runs every request on some instance, each with its own disk, and
that disk is wiped on the next deploy. Anything a user wrote or uploaded has to live
somewhere shared, or it disappears as soon as a different instance answers.

- **Drafts** - one JSON object per draft at `drafts/<userId>/<postId>.json` in the
  object store (`server/posts/repo.js`). Listing reads the objects under the user's
  prefix, so there is no shared index that two instances could clobber. Draft bodies
  are read from origin (`useCache: false`), never from the CDN, so a save is visible
  immediately.
- **Image variants** - WebP variants are uploaded to the same store under `images/`
  and the post HTML carries the store's CDN URLs (`server/images/storage.js`).
- **SQLite keeps everything else** - users, sessions, blog metadata, Search Console
  rows, indexing observations, image metadata. Those are either reconstructible from
  the provider or scoped to one instance; a user's own writing is not.

Storage is chosen once at boot (`server/config.js`):

| `DRAFTS_STORAGE` / `IMAGE_STORAGE` | Behaviour |
| --- | --- |
| `auto` (default) | Vercel Blob when `BLOB_READ_WRITE_TOKEN` (or a store id + OIDC token) is present, local disk otherwise |
| `blob` | Always Vercel Blob; fails loudly if no store is connected |
| `local` | Always disk (`data/objects`, `public/uploads`) - localhost and tests |

The publish ledger (`server/ledger/`) mirrors its rows to the same store under
`publish-ledger/`, using its own token if one is set, else the shared store's, else the
drafts store's. `LEDGER_BLOB_ACCESS` overrides the access mode; without it the ledger
follows the store it borrowed.

`BLOB_ACCESS` must match the store: `public` (Vercel's default) or `private`. Image
variants have to be public - they are embedded in published posts - so a private
store only works for drafts.

To connect the store on Vercel: Project → Storage → the Blob store → **Connect to
Project**. That sets `BLOB_READ_WRITE_TOKEN`; redeploy so the function picks it up.
`/healthz` and the boot log show which driver is active:

```
Storage: drafts -> blob (access: public) | images -> blob
```

Drafts from a database created before this change live in an unused `posts` table.
Copy them into the store once with:

```bash
node scripts/migrate-posts-to-blob.js --dry-run   # show what would move
node scripts/migrate-posts-to-blob.js             # copy, then drop the table
```

## Connecting paid/production services later (none required now)

| Blueprint component | Free/local equivalent used here | Production upgrade path |
| --- | --- | --- |
| Image CDN | Vercel Blob (free tier), or local disk for localhost | Cloudflare R2 (zero egress): implement `put()` in `server/images/storage.js`, set `IMAGE_STORAGE=r2` |
| Database | node:sqlite file (per-instance on serverless) | Supabase/Neon Postgres free tier: swap `server/db.js` queries |
| Background jobs (sitemap pings, social cross-posting) | Not in Phase 1 | BullMQ + free Upstash Redis, or a cron endpoint |
| Hosting | `localhost` | Vercel (with a Blob store for drafts + images), or any Node host with a persistent disk; set `BASE_URL` + OAuth redirect to match |

## Module seams (already wired for parallel work streams)

See `docs/MODULES.md`. In short:
- **Templates**: drop XML + manifest entry into `templates/` -> appears in the dashboard with download + install guide (`GET /api/templates`).
- **Keyword providers**: `server/keywords/provider.js` (fast autocomplete ideas + deep scored research) -> `GET /api/keywords/suggest`, `GET /api/keywords/research` + editor "Keyword ideas" panel. The deep path is implemented by `blogger-growth-modules/` (merged from the parallel work stream: keyword finder with low-competition scoring, social repurposing templates for Pinterest/X/LinkedIn, Featured Blogs Directory spec - see its README and specs).
- **Internal links / distribution**: `server/links/suggest.js` + `POST /api/links/suggest` already rank older posts from the Blogger post-list API; social modules consume the local `posts` table after publish.

## Search Console module (Phase 2, shipped)

`server/searchconsole/` mirrors the Blogger provider pattern:
- **Property verification + sitemap submission** - runs automatically the first time a
  blog is seen (`GET /api/blogs`), and on demand via `POST /api/searchconsole/:blogId/setup`.
  Submits `https://<blog>/sitemap.xml`, which every Blogger blog exposes natively.
- **Sitemap resubmission + URL inspection on publish** - every publish resubmits the
  sitemap (a discovery hint only; sitemaps never guarantee crawling or indexing) and
  inspects the live post URL to record Google's *observed* coverage state (`indexing`
  table, with the sitemap hint time stored separately from the observed status).
  Manual checks via `POST /api/searchconsole/:blogId/inspect` (read-only).
  There is deliberately **no "request indexing" call**: Google's Indexing API is
  restricted to JobPosting and livestream BroadcastEvent pages, and even an accepted
  notification does not confirm indexing. Submission success and observed indexed
  status are always reported as separate facts.
- **Fake provider** for demo mode simulates the whole lifecycle offline; the real client
  (`googleClient.js`) rides the same OAuth session. Scope is now
  `webmasters` (read/write) - if you already consented with the old readonly scope,
  sign out and reconnect to re-consent.

## Publish ledger (what the app actually published)

Every publish attempt writes one row to a durable record, including failed attempts and
dry runs: URL, publish time, SEO score, focus keyword, sitemap resubmission, and the
index status Google reported at that moment. Reports read the ledger instead of
reconstructing it from anyone's messages.

- `GET /api/publish-log` (JSON, `?format=csv`, `?format=report`, filters
  `since`/`until`/`status`/`blogId`), `GET /api/publish-log/:id`,
  `GET /api/publish-log/summary`, `POST /api/publish-log/sync`.
- `node scripts/publish-ledger.js --report --since 2026-12-12` prints the documented
  report shape; `--csv` prints the same rows as a table.
- The dashboard shows the ledger under "Publish ledger": one row per publish with URL,
  publish time, SEO score, focus keyword, sitemap resubmission and indexing-requested,
  plus CSV and report-JSON downloads.
- `POST /api/publish-log/sync` copies the blog's existing posts into the ledger (read-only
  against Blogger, idempotent) so the record covers posts published before or outside
  this instance; those rows say `source: "blogger_sync"` and leave unobserved facts null.
- Storage: the `publishes` table, plus one JSON object per row on Vercel Blob when a
  token is set (the ledger's own, the shared store's, or the drafts store's), so the
  record survives a cold start on a serverless host. Each row's `durable` field says
  which copies exist.
- Honest by construction: `live` is false for demo-provider and dry-run rows, and
  `indexingRequested` is false unless someone records a manual Search Console request
  (`POST /api/publish-log/:id/indexing-requested`) - the app itself only reads index
  status.

Full field reference and report guidance: [`docs/publish-ledger.md`](docs/publish-ledger.md).

## Bing submission module (shipped)

`server/bing/` adds the one index nudge a `.blogspot.com` blog can actually use.
Google's Indexing API covers only JobPosting and livestream pages, and IndexNow needs
a UTF-8 key file on the blog's own host - Blogger cannot serve one at the root, and a
`keyLocation` under `/p/` would only authorize `/p/` URLs, never `/YYYY/MM/post.html`.
Bing's URL Submission API needs no file on the site, only an API key from the Bing
Webmaster Tools account whose property was verified (importing the site from Search
Console verifies it in one step).

- **On publish**: the live post URL goes to `SubmitUrlBatch`, after the Search Console
  step and with the same tolerance - a Bing failure is reported, never fatal.
- **Quota-aware**: the allowance is read live from `GetUrlSubmissionQuota` (10,000
  URLs/domain/day, reset at midnight UTC, 500 per batch) instead of assumed, so a
  shared-domain allowance or a lowered quota cannot silently burn submissions.
- **Self-healing**: `GET /api/bing/status` reports published posts Bing has not
  accepted yet (scheduled posts that went live, failed calls, posts edited after
  submission); `POST /api/bing/submit` or `node scripts/bing-sweep.js` sends them.
- **Recorded**: every attempt lands in `bing_submissions` with its HTTP result; the
  verified property and last quota live in `bing_sites`.
- Full reasoning, sources and the operator setup: `docs/bing-url-submission.md`.

## What's left (blueprint roadmap)

**Phase 2 — Discovery & Indexing Engine** - COMPLETE
- ~~Search Console verification + sitemap submission~~ (`/api/searchconsole/*`, auto on onboarding)
- ~~Existing-post crawler → internal-link suggestions~~ (`/api/links/suggest`)
- ~~Template library~~ (4 themes in `templates/`)

**Phase 3 — Growth & Monetization**
- ~~Long-tail keyword finder~~ (`/api/keywords/research`, opportunity scoring)
- ~~Social repurposing~~ (`/api/posts/:id/repurpose` - pin/thread/LinkedIn + one-click
  intent URLs; live Pinterest/LinkedIn posting stays dry-run until the user's free
  developer apps are connected)
- **Featured Blogs Directory - DEFERRED.** Competitive research (2026-11-14) found the
  directory needs a ~$10/yr domain and ongoing moderation while delivering weak links;
  deprioritized unless real users ask for it.

**Freemium gating** (blueprint §8): 1 blog / 5 posts per month free; Pro tier unlocks
unlimited posts, CDN hosting, AI meta/schema generation and social auto-posting.

## Custom-domain nudge

Blogs still on a free `*.blogspot.com` subdomain see a persistent dashboard banner explaining why that is the #1 Blogger SEO mistake (slow trust-building, weaker credibility with readers and AI answers) and the four steps to fix it: buy a domain (Cloudflare Registrar suggested - at-cost pricing with free DNS), Blogger Settings > Publishing > Custom domain, add the two CNAME records, enable HTTPS redirect. The banner disappears automatically once every connected blog is on a custom domain.

## Design system

The UI is a custom "paper & ink" editorial design: Fraunces serif for the writing surface and headings, Inter for UI chrome, a forest-green accent on warm paper, and a hand-drawn-style pen-nib logo (`client/logo.svg`). Checklist items are grouped (Foundations, Focus keyword, Meta, Images, Links, AI search) with per-group pass counts, and the whole theme is tokenized in `client/styles.css` under `:root`.

## AEO features: llms.txt + Q&A blocks

Two answer-engine optimization tools live alongside the GEO checklist:

- **llms.txt generator** (`server/aeo/llmstxt.js`, `GET /api/blogs/:blogId/llms.txt`) -
  builds an [llms.txt](https://llmstxt.org) file from the blog's live posts (title, link,
  one-line summary) describing the blog for AI crawlers. Honest expectation: 2026
  analyses found most llms.txt files receive few or no crawler requests - it is free
  and harmless, not a proven traffic driver.
  Dashboard blog cards have an **llms.txt** button to preview, copy or download it.
  Blogger cannot host root files, so serve it from wherever Blogsmith is deployed
  (or any static host); drafts are never included.
- **Q&A block suggestions** (`server/aeo/qa.js`, `POST /api/qa/suggest`) - derives
  question-and-answer pairs from the post's own sections, phrased the way people ask
  AI engines ("What to pack" -> "What should I pack?"). The editor's **Suggest Q&A
  block** button previews the pairs and inserts them as visible content at the end of
  the post. No FAQ schema is emitted - Google retired FAQ rich results for most sites.
  Q&A blocks help readers and featured snippets directly; 2026 studies are mixed on
  whether they earn AI citations, so write them for readers first.

## Growth features (second wave)

- **Content refresh queue** (`GET /api/refresh-queue`) - live posts older than 28 days
  without an update are flagged on the dashboard (2026 studies put AI-citation
  half-life around a month); **Refresh now** re-publishes in one click, which sends a
  fresh sitemap hint and updates the post date.
- **Question mining** (`GET /api/keywords/questions`) - fans the seed out through
  question prefixes ("how to", "what is", "is", ...) on Google Autocomplete and keeps
  only genuine question phrasing - the one AEO tactic the 2026 studies consistently
  support. The editor sidebar's **Find questions people ask** button lists them with a
  coverage badge: green when an existing post already answers it, amber when it's a gap.
- **Search traffic dashboard** (`GET /api/searchconsole/:blogId/performance`) - pulls
  observed clicks/impressions/CTR/average position per post from the Search Analytics
  API (fully supported, read-only) and matches rows to posts by URL. The fake provider
  returns stable simulated numbers in demo mode.
- **Native scheduling + batch publish** - scheduling uses Blogger's documented path
  (insert draft, then `posts.publish?publishDate=...`; verified against Google's API
  reference), not a local cron. The dashboard posts table has checkboxes and a
  **Publish selected** button that runs the same audited publish flow per post
  (`POST /api/posts/batch/publish`), reporting per-post results.

## Stock photos + writing lint

- **Stock photo picker** (`server/images/stock.js`, `GET /api/stock/search`,
  `POST /api/stock/insert`) - the editor toolbar's **Stock photo** button opens a
  search modal (prefilled from the focus keyword), and the chosen photo is
  downloaded and run through the same WebP compression pipeline as manual uploads,
  with auto-written alt text (from the photo description/query, editable before
  insert) and photographer credit preserved. Unsplash/Pexels need the user's own
  free API key in `.env`; until then a deterministic demo provider generates
  placeholders locally so the full flow works offline. Download URLs are
  re-validated against the provider's CDN host on insert.
- **Writing quality lint** (`server/seo/lint.js`, `POST /api/seo/lint`) - local,
  no-external-API readability and grammar checks surfaced in the editor sidebar
  under "Writing quality": long sentences, passive voice, wall-of-text paragraphs,
  repeated words, double spaces, space-before-punctuation, common misspellings
  (conservative list of words that are never correct English) and filler-word
  overuse. Complements the checklist's single Flesch score with fixable,
  issue-level detail.

## Monetization readiness kit + orphan detection

Two revenue-adjacent tools (`server/monetize/kit.js`, `server/links/orphans.js`):

- **Monetization readiness** (dashboard **Monetization** button, `GET /api/blogs/:blogId/monetization`) -
  an AdSense approval checklist computed from the blog's real state: privacy/about/disclosure
  pages present, published-post volume and depth, custom domain, plus clearly-marked manual
  confirmations (contact info, original content, navigation). It also scans published posts
  for affiliate links and escalates the disclosure page from "warn" to "fail" when any exist.
- **Legal page generator** (`POST /api/blogs/:blogId/monetization/page`) - one click generates and
  publishes a Privacy Policy (incl. cookie/ads language), About page or FTC-compliant Affiliate
  Disclosure as a Blogger **static page** (`pages.insert`; real API only called in live mode,
  otherwise the exact payload is stored - same honesty rule as posts). Already-existing pages on
  the live blog are detected by title via `pages.list`.
- **rel="sponsored" tagging + FTC disclosure in the editor** - the analyzer gains a Monetization
  check group: affiliate links (amzn, tag=, ShareASale, Impact, Gumroad, etc.) without
  `rel="sponsored"` fail, and posts with affiliate links but no visible disclosure near the top
  fail (FTC conspicuousness). The toolbar **Sponsored** button toggles `rel="sponsored noopener"`
  on the selected link (TipTap Link extended with a `rel` attribute), and **Insert disclosure**
  drops a plain-language FTC block at the top of the post. `tagSponsoredLinks()` is also exported
  for one-shot cleanup of existing HTML.
- **Orphan-post detection** (dashboard **Orphan posts** button, `GET /api/blogs/:blogId/orphans`) -
  builds the internal link graph across all published posts (provider post bodies + locally
  published drafts) and lists posts with zero inbound internal links. URL matching collapses
  Blogger's variants (`?m=1`, trailing slash, http/https, www), and self-links never count.
  The fix path is the existing **Suggest links** flow from a related post.
- **Lane-aware "Related reading" block on publish** - each published post ends with links to two
  or three earlier posts, picked in this order: posts sharing the draft's Blogger label(s), ranked
  by shared title terms and topped up with the newest same-label posts; then posts with a real
  term match under a different label (same topic, no shared label); and only then the newest posts
  from other lanes. That last case is not passed off as related: the block becomes **More from the
  blog** and says the lane was empty ("Nothing else carries the Health label yet, so these are
  the newest posts from other topics."). `pickRelatedPosts()` in `server/links/suggest.js` does the
  picking, `relatedBlock()` builds the markup, and the publish response reports `relatedLane`
  (`label` / `topic` / `cross-lane`) plus `relatedDbg` for audit.

Demo mode ships a realistic corpus: three fake posts with bodies, one deliberately orphaned.

- **Topic hub pages + automatic hub links** - one Blogger static page per lane, rebuilt from the live post
  list on every publish (`server/links/hubs.js`): an answer-first intro, the stories grouped by theme with a
  one-line summary each, a chronological list, and `CollectionPage`/`ItemList` JSON-LD. Each new post in the
  lane gets a "Filed in the AI lane" line linking back to its hub, in the same flow as the related-reading
  block; a hub created by that publish is linked in the post-publish PATCH, so the first post in a lane is
  never left unlinked. A hub page that was created or rebuilt also triggers a `sitemap-pages.xml`
  submission (Blogger lists pages outside `sitemap.xml`, and the hub is rebuilt on every publish in its
  lane, so its lastmod moves even when the page itself is old) and a Bing submission.
  `GET /api/blogs/:id/hubs` previews them, `POST /api/blogs/:id/hubs/sync` rebuilds them.
  Reasoning: [`docs/topic-hubs.md`](docs/topic-hubs.md).

## Crawler and feed surface

`robots.txt`, the Atom and RSS feeds, both sitemaps, the favicon and touch icons, the error page and the
pagination links are all Blogger-side and none of them is written by the publish path, so nothing fails
when one of them rots. `node scripts/crawl-audit.js` checks all of it against the live blog (public URLs
only, no credentials, about 30 seconds) and exits 1 on an error. Checks live in
`server/crawl/surface.js`; findings and the exact Blogger-side fixes:
[`docs/crawl-surface.md`](docs/crawl-surface.md).
