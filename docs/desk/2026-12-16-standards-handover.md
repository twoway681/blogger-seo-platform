# Standards handover - 16 December 2026

What the standards editor left behind, and what the next person on this seat has to do.

## What is in the repo now

- `docs/desk/standards.md` - the register. The bar in the order it is run, the image rule
  (blocking, new today), the twelve page-level checks a person does, the block log, and the
  fix list for the editor.
- `scripts/desk/standards-check.cjs` - the runner. It calls the real claim gate
  (`server/claims/check.js`, the same one the publish path calls) and then the shape and
  image rules, and prints `BLOCK` or `flag` with a rule id. Exit 1 on any block.
- `docs/desk/drafts/README.md` - the draft naming and the sources sidecar the gate needs.

Nothing here rewrites copy and nothing here publishes. A block is a message to the editor.

## Run it

```bash
node scripts/desk/standards-check.cjs              # every draft in docs/desk/drafts
node scripts/desk/standards-check.cjs draft.md     # one
```

A draft needs `<draft>.sources.json` with `[{url,title,text}]` and the passage pasted into
`text`. Without pasted text the gate only compares links, and the runner blocks on that
(`gate-3`), because a link does not prove the number is in it.

Validated on 16 December against the three published pieces, reconstructed from their live
HTML: it blocks the Metroid page for no image and no Sources H2, the Oblivion post for no
freshness line, a caption that carries a cause, and "most PCs", and the guide for two
instruction sections that never say whether the advice was tried on our hardware. A clean
synthetic draft passes with no blocks, so the rules are not firing on shape alone.

Two rules went in late on 16 December on the main agent's ruling, and both block:

- `claim-1` - a generalisation over a population no source measured ("most PCs", "most
  players"). A population generalised from two test machines is the same fault as a
  computed ratio.
- `claim-2` - a section that instructs the reader (an ordered list, or a "What to try"
  heading) without one line saying whether we tried it or it comes from documentation.

## Image use: the owner's call

Publisher art is the default, credited and linked. The credit is not legal protection, it is
what makes the use read as normal editorial practice rather than a rip. Two hard limits:
never crop out a publisher's mark or watermark, and never pass someone else's screenshot off
as our own capture (the checker blocks the second, `img-8`, and flags any mention of a crop,
`img-9`). If anyone asks for an image to come down, it comes down the same day and our own
card replaces it.

A permission-and-asset-terms gate was drafted on the night of 16 December and the owner
overruled it directly. Do not reintroduce it. The register records the decision in section
2.1 so the next person does not spend another evening on it.

## What is blocked, and who fixes it

`docs/desk/standards.md` §6. Three live pieces fail the new image rule and are the editor's
to fix: Oblivion (a Radeon HD 5570 hero in a 2026 CPU-limited story), the stutter guide (a
an RTX 2080 and no picture of an overlay in a piece about reading an overlay), and the
Metroid page (no image at all, so no `og:image` either).

The page-level defects in §4.2 to §4.5 - zero-height header on post pages, an empty H1 with
the title in an H3, a byline that renders as "- December 16, 2026", no About or Contact
page, the default Blogger homepage - are the blog template and settings. They need the app
owner, and every new piece ships with them until they are fixed.

## Morning of 17 December: the first real run

Three drafts were in `docs/desk/drafts` (Decepticon, Oracle capex, shader compilation) and
all three clear the machine checks. Two needed a person, and both are in the block log: the
Oracle headline asserts Nvidia funds the build where the body only has Semafor's unnamed
sources, and the Decepticon piece carries two readings of the same day's star count that
disagree by 442 without saying so.

Three runner changes came out of the run: `img-3` now matches the 7.4 amendment (credit and
link; licence only for Commons), the in-body link check accepts a link to any post on either
blog rather than Setve Guides only, and the quote check now fires only on quoted text set as
link text, because 46 inline quotations in a piece is normal prose. A README in the drafts
folder is no longer read as a draft.

## Voice, settled 17 December

We and our, never I. A publication is not a personal blog and the desk is eight agents, so a
singular voice implies a person who does not exist. `voice-1` flags first-person singular in
a draft; a quoted speaker keeps theirs. House style is the main agent's call and this is it.

## Saying "nothing is live" with evidence

On 17 December I reported AI Pulse as unchanged since 12 December. That was wrong: the blog
has 12 posts and the newest was DeepSeek at 20:08 IST on 16 December. I had read the
homepage through a fetch that returned a stale list; the feed showed the truth in one call.

So: read `https://blogsmithai.blogspot.com/feeds/posts/summary?alt=json&max-results=15` for
publication state, not the homepage, and quote the URL and the time it was read whenever you
report that something is or is not live. A plain curl of the blog is captcha-blocked from
here, which is why the feed is the reliable route.

## Still open

- No drafts existed when this was written, so the morning run has never had a real draft
  through it. First run tomorrow is the real test of the rules, and expect one or two of
  them to be too strict on a real piece; adjust the rule, not the piece, and note it in the
  register.
- `editor-standards.md`'s template opens the body with `# <title>`, which its own rule 3
  forbids and the runner blocks (`shape-2`). One of the two has to change.
- Nobody has decided who the author is. The byline, the About page and the contact route
  all wait on that, and it is the owner's call.

## Where the branch is

`desk/standards-editor`. Merge to main is the main agent's call; the other desks read
`main`, so until it merges they will not see the register or the runner.
