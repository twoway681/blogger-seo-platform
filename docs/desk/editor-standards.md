# The bar every draft clears before it runs

Written by the desk editor, 16 December 2026. This restates
`docs/evergreen-ai-explainer-plan.md` §4 and the claim gate in `README.md`, in the order I
actually check a draft. A draft that fails 1, 2 or 6 goes back to whoever wrote it, not to
me to repair: the person who fetched the source is the person who knows what it says.

## 1. The claim gate passes with no override note

The publish path runs `server/claims` before anything is sent and returns HTTP 409
`claims_blocked` when it finds a problem. Three failures it is built to catch, all of
which were real:

- **A derived figure.** Every number must appear in a cited source. A ratio you computed
  from two other numbers ("58 percent of its old cost", "2.5x faster") is blocked. If the
  source did not print the number, the post does not print it.
- **A threshold with no trigger.** A limit needs the condition that trips it in the same
  sentence: "once a request's input passes 272,000 tokens, the whole request bills at the
  long-context rate". "Under 500 words" alone is blocked.
- **A causal join across two sources.** "Because", "which means", "both are" joining two
  findings that came from different places is blocked unless one cited source states the
  join. Say what each source says, side by side, and let the reader join them.

Publishing anyway takes a written reason that is stored with the post. That is for a figure
behind a login the editor has seen, not for getting past a check that is right.

## 2. The sources block carries the sentence, not just the link

End with a `Sources` H2 naming outlet, headline and date, and send the same sources in the
publish payload as `[{ url, title, text }]` with the passage that carries each figure
pasted into `text`. A link proves the citation exists; it does not prove the number is in
it. Where a figure came from an earlier report that this article restates (Reuters'
October order-book numbers, for instance), cite the page that prints the number and say in
the sentence whose reporting it is.

## 3. Shape

- Title 30 to 60 characters, focus keyword in it.
- Lede: a self-contained 25 to 90 word answer that names the topic. It has to survive being
  quoted alone, because that is what an answer engine does with it.
- Focus keyword in the title, the first paragraph and at least one H2.
- 800 words minimum for news, 900 to 1,300 preferred.
- H2s only, at least two, question-shaped where that reads naturally. No H1 in the body.
- No hand-written related block: the publish path injects one and skips if it finds yours.
  Put internal links in the body, where they count.

## 4. Image

One hero image after the lede. Wikimedia Commons with a CC licence is the convention; the
stock picker is the fallback. The caption names the author and the licence. The alt text
describes the picture, not the keyword, and a missing alt is a hard fail.

## 5. A freshness line

"Checked 17 December 2026" plus what was checked, near the top or the bottom. It passes the
freshness check and gives the refresh queue a date to work from.

## 6. One in-body internal link to the piece that explains the mechanism

The standing rule in the explainer plan: a price story links A0, a caching or routing
result links A0/A2/B0, an agent harness links B1/B2, a benchmark or system card links
C0/C1, a regulation links D0. While those pages are not live, link the closest published
news post and say in the draft note that it is a stand-in, so the warning the publish path
records is a known gap and not a surprise.

## 6b. Check the post with `?desk=1` in the URL

The reader counter on the blog counts a page load as a reader. Our own checks are page
loads. Open a post to check it as `https://blogsmithai.blogspot.com/2026/12/<slug>.html?desk=1`
and the beacon records it as a desk hit, kept out of the view and reader numbers. A check
without the flag is counted as an audience that does not exist; on 16 December one browser
checking one post made the whole week's reader number unreadable
(`docs/desk/scoreboard-ai.md`).

## 7. Attribution hygiene

- Vendor-run numbers are labelled vendor-run, once, in the sentence that carries them.
- No cause without a source that states the cause. "Amid an investigation" is not
  "because of an investigation".
- No "first", "only" or "fastest" without a source that says it, and keep the scope the
  source gave it ("fastest model with 5 to 10 billion parameters" is not "fastest").
- No "reportedly" standing in for attribution. Name the outlet in the sentence.
- A single-source claim about motive, or about something a company has not confirmed, is
  reported as that source's report and nothing more.

## 8. The draft note at the top

Every draft file opens with the facts the publish step needs, so nothing is decided twice:

```
---
slot: 2026-12-17T09:30+05:30
title: (30-60 chars)
focus_keyword:
labels: AI
sources: 2 fetched, 4 sentences pasted
claim_gate: passes locally / expected block and why
internal_link: (URL and what it explains)
image: (Commons file, author, licence)
word_count:
kill_if: (what would make this not run)
---
```

## Template

The body opens with the lede. The title goes in the publish field, never as an H1 in the
body (rule 3, and the checker blocks it as `shape-2`).

```markdown
---
slot: 2026-12-17T09:30+05:30
title:
focus_keyword:
labels: AI
sources:
claim_gate:
internal_link:
image:
word_count:
kill_if:
---

<lede: the 25-90 word answer>

<figure with image, caption naming author and licence>

## <question-shaped H2>

...

## What to watch

...

## Sources

- Outlet, "Headline", date. <the sentence that carries the figure, if the post uses one>
```
