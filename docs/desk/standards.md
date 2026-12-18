# The standards register

Run by the standards editor. Nothing on Setve Guides publishes until this file's checks
pass and a person has read the piece. This is the desk's own bar, in the order I run it,
with the rule ids the checker prints so a block in the log can be traced to a rule.

`docs/desk/editor-standards.md` is the editor's restatement of the same bar for writers.
Where the two disagree, this file wins and the disagreement gets fixed in both.

## How a morning runs

```bash
node scripts/desk/standards-check.cjs            # every draft in docs/desk/drafts
node scripts/desk/standards-check.cjs path.md    # one draft
```

Exit code 1 means something blocked. The script runs the claim gate exactly as the
publish path runs it, then the shape and image rules, then flags the things only a
person can judge. A draft needs a sibling `<draft>.sources.json` holding
`[{ "url", "title", "text" }]` with the passage pasted into `text`, because the gate
cannot check a sentence against a link.

The script cannot see a rendered page. It reads the draft's HTML. Everything in section 4
is mine to catch, and section 4 is where every failure so far has come from.

---

## 1. The claim gate

Unchanged from `editor-standards.md` §1: a derived figure, a threshold with no trigger, or
a causal join across two sources blocks the piece. Publishing anyway takes a written
reason stored with the post.

Two things the gate does not do, which the rest of this file exists for:

- It reads the draft, not the page. A post can pass the gate and still render with no
  image, no byline, an empty H1 and a caption that states a cause.
- It checks figures against pasted source text. If the pasted text is thin, the figure
  passes on a weak match.

**Paste the whole release, not the paragraphs with numbers in them (18 December 2026).** A
claim whose sentence is absent from the paste does not look like an unsourced claim to the
gate. It looks like a sentence with no figure in it, so there is nothing to match and the
gate stays quiet. The FTC piece passed with four of its specific claims missing from its
sources file and all four present in the live pages: the April 2025 notice update, the
order's requirement to implement a program to comply with the COPPA Rule, the author's job
title, and a product detail. The copy was right and the file could not prove it. The rule is
the whole source, or the whole section the claims come from, pasted in. A sources file at
half the length of the page it cites is a warning, not a saving.

## 2. The image rule (blocking, from 16 December 2026)

**Every post and every evergreen page carries at least one real image of its actual
subject, sourced from the publisher or the platform, and credited with a link. No image of
the subject, the piece does not pass.**

The rule is blocking, not a note. It is checked before the piece is read, and a piece that
fails it goes back to the writer without further comment.

### 2.1 What we may use, and what the credit is for

The owner's decision, 16 December 2026, recorded here so nobody re-litigates it or quietly
reintroduces a permission gate:

- **Publisher art is the default**, credited and linked to the source. The credit is not
  legal protection. It is what makes the use read as normal editorial practice rather than
  a rip, and it is also the thing a reader checks.
- **Two hard limits.** Never crop out a publisher's mark or watermark. Never pass someone
  else's screenshot off as our own capture.
- **If anyone asks for an image to come down, it comes down the same day** and our own card
  replaces it. That is the whole policy.

So the sourcing order below is about finding a real image of the subject and crediting it
properly. It is not a licensing exercise, and no piece waits on asset terms research.

What counts as "of the subject":

- **A game piece**: the game. Key art, an official screenshot, a store page image, a
  platform's own capture, or our own screenshot of the thing the piece is about. A
  screenshot we take of the overlay, the settings menu or the frame graph is the strongest
  image a hardware guide can carry, because it shows the reader the thing being described.
- **A hardware piece**: the actual hardware being discussed, or the measurement being
  discussed. A chart of the reviewer's own numbers, credited and linked to the review, is
  an image of the subject. A photo of a different card is not.
- **A studio or policy piece**: the studio's own logo or press image, a platform's official
  image, or the document itself.

What does not count, whatever the licence:

- a stock photo of "a graphics card", "a computer", "a controller", "a screen";
- a generic Wikimedia photo of hardware that is not the hardware in the piece;
- our own generated card, except as the fallback below;
- any image whose caption has to explain why it is there ("A graphics card. This game is
  limited by the processor."). If the caption has to apologise for the picture, the
  picture is wrong.

Where to source it, in this order:

1. The publisher's press page or press kit (Nintendo, Bethesda, the studio's own newsroom).
2. The official store listing or product page (the same page the facts are cited from, so
   the image and the fact share a source).
3. The platform's own store page (Steam, PlayStation Store, Xbox, eShop).
4. An official social post from the publisher or studio, linked in the credit.
5. Our own screenshot, taken from a copy we are entitled to run, with the date it was
   taken in the credit.

Credit: name the rights holder in the caption, say what the image is, and link to the page
it came from. A Wikimedia file also names the photographer and the licence, with the file
page linked. Our own capture says so and carries the date it was taken. "Image: Nintendo, press kit, via the Nintendo store listing
(link)" is enough. A Wikimedia file is acceptable only when it is genuinely of the subject
(the studio's logo, the actual card, the actual console), and then the caption carries the
photographer, the licence and the file page link.

The fallback: our own generated card is used only when no official image of the subject
exists yet (an unannounced game, a product with no press assets). Then the card is labelled
as ours in the caption, and the draft note records `image_fallback: why no official image
exists`. The fallback is never the default and never used because sourcing was a nuisance.

Why this is a blocking rule and not a preference: a games site with no games in it is the
one thing a reader sees before they read a word. Three live pieces went out this way
(section 5). The publish-time score passed them (95/100 on the guide, 98/100 on the Metroid
page) because the analyzer only counts that an `<img>` exists and that it has alt text
(`server/seo/analyzer.js`, the `images` and `img-alt` checks). It cannot tell a Radeon
HD 5570 from Oblivion Remastered.

## 3. Shape and sourcing (the script's other checks)

| id | Check |
|---|---|
| `gate-1/2/3` | claim gate blocking / flags / no pasted source text (no text blocks the piece) |
| `img-1` | no image at all |
| `img-2` | alt text missing or meaningless ("Image", "graphic", "hero", under 12 characters) |
| `img-3` | no caption naming the rights holder and the page it came from, with a link. A Wikimedia/Commons file also needs its licence in the caption (amended 17 Dec 2026, see 7.4) |
| `img-4` | the caption carries a claim (flag: a claim belongs in the body, where it can be cited) |
| `img-5` | the picture does not show what `image_subject` says |
| `img-6` | no `image_subject` line in the draft note (flag: nobody wrote down what the picture shows) |
| `img-7` | `subject` and `image_subject` share no word: the picture is not of this piece |
| `img-8` | the caption claims our own capture ("our screenshot", "we captured") but the file is hosted somewhere other than our own blog or CDN |
| `img-9` | flag: the caption or alt mentions a crop, so check no publisher mark or watermark was cut |
| `shape-1` | title not 30 to 60 characters |
| `shape-2` | an H1 in the body (H2s only) |
| `shape-3` | fewer than two H2s |
| `shape-4` | lede not 25 to 90 words |
| `shape-5` | under 800 words (900 for a guide) |
| `shape-6` | no freshness line |
| `shape-7` | no Sources block at the end |
| `shape-8` | no in-body lane link to another post on the same blog (a link to the other blog never blocks; it just does not count) |
| `claim-1` | a generalisation over a population no source measured ("most PCs", "most players", "all setups"). Blocking; a flag when a source's own text carries the phrase |
| `claim-2` | a section that instructs the reader (an ordered list, or a "What to try" heading) without one line saying whether we tried it or it comes from documentation. Blocking |
| `read-1..5` | flags for a person: caption that describes the picture instead of its relevance, absolute wording, "we tested" with no hardware named, straight-quoted store text set as link text |

**Which blog a draft is for.** The draft header says so with `blog: https://<blog>/`, or with a full URL in `internal_link`. The explicit field wins when both are present. The lane label (gaming, AI) is only a fallback for drafts that predate the field, because inferring the blog from a label checks the wrong blog the moment a piece does not fit the label or a third blog exists.

**The lane link is on the same blog (`shape-8`).** The lane exists to put a piece next to
the one carrying its mechanism, and the mechanism lives on the same blog, so an AI post
whose only lane link is a games guide satisfies the letter and defeats the purpose. A link
to the other blog is an ordinary link: it never blocks, it simply does not count as the lane
link. The runner takes the blog from the draft's `internal_link` host, or from the lane
label when there is none, and names the expected blog when the only link is elsewhere.
Settled by the main agent on 17 December 2026.

### 3.1 The runner must never punish good writing

A checker that blocks a correct piece teaches the desk to write around it, which is worse
than having no checker. Every rule below was fixed after it caught a good piece:

- An apostrophe inside an alt ("Oracle's funding bridge chart") used to end the attribute,
  so the alt read as "Oracle" and blocked as too short. Attributes are read to the quote
  that opened them, and a `>` inside a quoted value no longer ends the tag.
- A caption credited "Photo by X" or "Image courtesy of X" was not recognised as a credit
  because the pattern wanted a colon.
- "Taken by us" was not recognised as our own capture.
- The freshness line was matched inside a 120-character window, so a long and precise one
  failed. It is matched sentence by sentence now.
- The instruction rule fired on the bare word "settings", so a descriptive heading like
  "What the settings do" demanded provenance.
- A numbered list in a markdown draft became a bullet list, which removed the signal the
  instruction rule reads.
- `img-3` tested the whole document for a link, so a caption with no link passed whenever
  the body had one; and the Commons licence check looked only at the first image.
- The quote check fired on any straight quote, so 46 normal inline quotations read as a
  defect. It fires only on quoted text set as link text.

`voice-1` and a long quotation. On the GPU kill switch piece the check fired four times and
every one was Lutnick saying "I think" inside quoted testimony. A quoted speaker keeps their
I (§4.16), so the check is meant to skip quoted spans and does not. Until it does, a `voice-1`
flag on a piece built on direct quotation is read by a person rather than obeyed, and the
person should say which instances were quoted and which were the writer's.

`img-2` and an apostrophe in the alt. Re-verified on 17 December with a synthetic draft whose
alt reads "Oracle's funding bridge chart, showing vendor financing and prepayments": the
attribute parses as one value and does not block, so the fix from 16 December holds. A writer
reported on 17 December that it still truncated the alt and worked around it by rewriting the
alt without apostrophes; the workaround is harmless, the report is stale, and nobody should
spend a session on it again.

`tests/desk-standards.test.js` holds a case for each, plus the image limits and the lane
link. Run it with `node --test tests/desk-standards.test.js` (no install needed).

Known rough edges, left on purpose: `textOf` strips anything between angle brackets, so a
literal "a < b > c" in prose loses text; a nested `<p>` truncates a caption but fails safe
by blocking; sentence splitting can break on "e.g." in the quoted excerpt of a finding,
which changes the quote and not the verdict.

Two draft-note fields are now required, and the script blocks on the second one:

```
subject: Metroid Ravenous release date and platform      # what the piece is about
image_subject: Metroid Ravenous key art, Samus in the Metroid Suit   # what the picture shows
```

## 4. What a person catches in five seconds

The script cannot see the page. These are the things that make a reader conclude nobody
looked, written as rules because every one of them has now happened.

**4.1 Open the live page, not the draft.** Every piece is read at its URL, on the rendered
page, before it passes. The draft and the page are different artifacts and the gap is where
the failures live.

**4.2 The page has a site on it.** The header carries the blog's name as it is written
("Setve Guides", not "setveguides"), and a reader on a post can see it and get home. On
16 December every post page rendered with a zero-height header: no site name, no logo, no
navigation, and the post title as an H3 under an empty H1. A reader arriving from search
could not tell what site they were on. Check the header renders, the H1 is the title, and
the nav has a link to the hub.

**4.3 The front page is not a default list.** The homepage was the stock Blogger "Posts"
list: no images, no tagline, excerpts cut mid-sentence, and an image caption running inline
in the body text ("A graphics card. Oblivion Remastered is limited by the processor on most
PCs. Photo: Evan-Amos, public domain"). Check the homepage shows the newest stories with
their images and clean excerpts.

**4.4 A byline, and a page behind it.** Every post renders a byline with a name, and the
site has an About page that says who writes it and a contact route. As of 16 December the
byline renders as a bare "- December 16, 2026", no author exists anywhere on the site, and
`/p/about.html`, `/p/contact.html` and `/p/privacy.html` all return 404.

**4.5 The picture is the subject.** Section 2. A guide about reading a frame-time graph
carries a picture of a frame-time graph. A page about a Nintendo game carries Nintendo art.
Two different pieces do not carry the same class of stock photo.

**4.6 The credit is honest about who took it.** A publisher screenshot is credited to the
publisher, never captioned as ours. Our own capture says so and carries the date. Nothing is
cropped in a way that removes a publisher's mark or watermark.

**4.7 Every share of the piece has a picture.** `og:image` present and showing the subject,
not the blog default. The Metroid page has no `og:image` at all, so every share of it is a
bare link.

**4.8 Quotes look like quotes.** Store-page text is set as a quote or paraphrased in our
own sentence, not as blue link text mid-sentence. The Metroid page renders 28 straight
quotes, most of them link text, which reads as a link dump.

**4.9 The numbers carry their conditions.** A frame rate carries the resolution, the
settings and the hardware; a price carries the region and the currency; a date carries the
timezone if it has a time. "23 to 35 percent faster" in a lede is fine only because the
body states the rig; a lede figure with no rig anywhere is a block.

**4.10 Instructions say where they come from. Blocking (`claim-2`).** A guide that says "cap
the frame rate just under what the game averages" says whether we tried it or whether it is
the vendor's documentation. "We tested" requires the hardware named in the same piece. The
rule bites on any section with an ordered list or a "What to try" heading: one line in that
section, either the rig and the fact that we ran it, or "not tested here; this follows
Valve's and NVIDIA's documentation".

**4.11 A generalisation is a figure. Blocking (`claim-1`).** "Most PCs", "most players",
"all setups" is a number nobody printed, and it is the same fault as a computed ratio.
Scope it to what was tested ("on the two machines Digital Foundry used") or cite the
source that measured the population. The ruling came from the main agent on 16 December
2026: a piece that instructs without saying whether we tried it is a claim, and a
population generalised from two machines is a claim.

**4.12 One story, one place.** The hub lists each story once. On 16 December it listed all
three stories twice, under "Latest" and again under "All stories by date", on a blog with
three stories.

**4.13 The nav is not broken.** The Pages menu listed "Home" three times. Check the nav
renders once, with the pages that exist.

**4.14 Sources carry dates.** Outlet, headline and date, per source, not just the link.

**4.15 The headline may not assert what the body only reports (`head-1`).** A title is read
by people who never reach the third paragraph. If the body says "Semafor reported, citing
people familiar, that the deal is Nvidia's" and that Oracle did not name the supplier, the
headline cannot say Nvidia funds the build. Either the headline carries the attribution
("Semafor says Nvidia funds Oracle's build") or it asks the question instead.

**4.16 We and our, never I (`voice-1`).** These are publications, not personal blogs, and
the desk is eight agents: a singular voice implies a person who does not exist. "I read it",
"I found no other account", "my reading" all become "we", "our reading", or the plain
passive. Settled by the main agent on 17 December 2026 after the Decepticon draft went out
in the first person. The one exception is a quoted speaker, who keeps their own I.

A `voice-1` flag is a block for the desk. The script flags rather than blocks because it
cannot always tell a written I from a quoted one; a person can, and having read the
instances it stays a block until they are ours or reworded. The Decepticon draft shows why
the flag alone is not enough: it was flagged on the first run, logged, and came back
unchanged on the second.

**4.17 The slot line matches the calendar (`slot-1`).** The draft note's `slot:` is what the
publish queue reads, so it is the one field in the note that can put a piece out at the
wrong time. Check it against the desk calendar when the piece is ready, not when it was
written. On 17 December the shader guide's note said 17 December 19:00 while the games
calendar had it at 18 December 09:00, because a guide takes a morning slot with a day to
gather. A mismatch blocks until the note and the calendar agree.

**Correction, 17 December 2026, second run.** The first-run entry above says "the games
calendar has it at 18 December 09:00". There is no such file in the repo: `docs/desk/calendar.md`
holds January and February dates and the standing rules, and `docs/desk/publishing-cadence.md`
holds the morning slot at 09:00. Read the cadence as the calendar for slot times until a dated
games calendar exists, and do not write "the calendar" for a rule that comes from the cadence.

**Correction, 18 December 2026.** The shader guide's note no longer carries a date at all: it
is parked at `slot: none` with the reason, because the live stutter guide already covers the
query. Everything above about which date the note held is history; the note now says why it
holds none.

## 5. The block log

Every block, with the rule and what it was. A block that repeats is a rule that is not
being read.

| Date | Piece | Rule | What it was |
|---|---|---|---|
| 16 Dec 2026 | Oblivion Remastered performance fix (live) | `img-1`, `img-7` | Hero is a Sapphire Radeon HD 5570 (1GB DDR3, PCIe 2.1) in a piece about a 2026 game measured on a Ryzen 5 5600 and an RX 9070 XT. Caption reads "A graphics card. Oblivion Remastered is limited by the processor on most PCs, not by the GPU." The caption states a cause the piece never sources, and admits the picture is not the subject. |
| 16 Dec 2026 | Stutter guide (live) | `img-1`, `img-7` | Hero is an MSI GeForce RTX 2080 Gaming X Trio on a white background, credited Jacek Halicki, CC BY-SA 4.0. A guide about reading a frame-time graph carries no graph, no overlay and no game. Caption: "A graphics card is one half of the picture." |
| 16 Dec 2026 | Metroid Ravenous page (live) | `img-1` | No image at all, so no `og:image` either. A page about a Nintendo game with no Nintendo art. |
| 16 Dec 2026 | Metroid Ravenous page (live) | `shape-7` | Sources are a paragraph, not the Sources H2 the bar asks for; the Nintendo entries carry no dates. |
| 16 Dec 2026 | Oblivion Remastered (live) | `shape-6` | No freshness line anywhere in the piece. |
| 16 Dec 2026 | Oblivion Remastered (live) | `claim-1` | "Oblivion Remastered is limited by the processor on most PCs" generalises from the two machines Digital Foundry tested to the whole PC population. |
| 16 Dec 2026 | Stutter guide (live) | `claim-2` | "The order of checks that finds the cause" and "What to try, shortest fix first" both instruct the reader and neither says whether the advice was tried on our hardware or comes from vendor documentation. |
| 16 Dec 2026 | All three (live) | 4.2 | Post pages render with a zero-height header, an empty H1 and the title as an H3. |
| 16 Dec 2026 | Homepage (live) | 4.3 | Stock Blogger "Posts" list: no images, excerpts cut mid-sentence, an image caption inline in the excerpt. |
| 17 Dec 2026 | Oracle capex (held draft) | `head-1` | Title: "Oracle AI Capex: Nvidia and Its Customers Fund the Build". The body's only support for Nvidia is Semafor citing people familiar, and it says plainly that Oracle did not name the supplier. The title states as fact what the body reports as one outlet's sourcing. |
| 17 Dec 2026 | Decepticon (held draft) | 4.8 note | Three star readings in one piece: 16,759 on 16 December from the tracker, 17,201 from The Terminal the same day, 17,937 at 08:00 on 17 December from GitHub. Each is attributed, but the two readings of 16 December disagree by 442 and the piece does not say so. A reader who notices stops trusting the rest. |
| 17 Dec 2026 | Shader guide (draft) | `slot-1` | Draft note says 17 December 19:00; the games calendar has it at 18 December 09:00. The queue reads the note. |
| 17 Dec 2026 | Decepticon (held draft) | voice | First person singular throughout ("when I read it", "I found no independent test"), where every published piece on the blog uses we and our. House style, not a fact: the editor's call, but it should be one or the other across the desk. |
| 17 Dec 2026, second run | Oracle capex (held draft) | `head-1` | Title: "Oracle AI Capex: Semafor Says Nvidia Funds the Build". The attribution was fixed after the first run and the state was not. The 10-Q says no borrowings were outstanding at 30 November, so Nvidia has committed a facility and has not funded anything, and the present tense says otherwise. "The build" is wider than the reporting as well: Semafor has a $15.7 billion equipment facility inside Oracle's $25 billion of contracted vendor financing, against about $110 billion of deferred outlay. The lede carries the same widening ("vendor financing that Semafor reported comes from Nvidia"). |
| 17 Dec 2026, second run | Oracle capex (held draft) | `img-4` | Caption: "the company added the split between them this quarter". No source says the split is new; the release and the call print the three components without saying when they first appeared. |
| 17 Dec 2026, second run | Oracle capex (held draft) | 4.9, minor | The lane link describes our 12 December Bedrock post as saying "the capacity underneath belongs to whoever signed for it". The post says the harness runs inside the customer's AWS account and that data stays in the account boundary; it does not say who owns the capacity, so a reader who follows the link finds a different sentence. |
| 17 Dec 2026, second run | Decepticon (held draft) | `voice-1` | Five first-person singulars, the same ones logged yesterday and still there: "when I read it", "I found no other technical account", "I found no independent test", "I did not find that line in the README I read". |
| 17 Dec 2026, second run | Decepticon (held draft) | `read-2` | "Its readings from 13 to 16 December all show a gain" against the tracker's own daily row for 16 December, which reads "+0 ... partial". Its three-hourly windows all gain; the daily reading does not. Say which reading is meant. |
| 17 Dec 2026, second run | Shader guide (draft) | `img-4` | The caption says the game is "published by Activision". The Microsoft post that supplies the screenshot and the Modern Warfare 4 identification does not name a publisher. |
| 18 Dec 2026 | Oracle capex (held draft) | `head-1` | Title: "Oracle AI Capex: Who Pays for a $90 Billion Build?" The $90 billion is the floor of the fiscal 2027 capex guidance, which the body prints as "$90 billion to $95 billion", and it is smaller than the $110 billion deferral the piece is about and a fraction of the ~$220 billion the release's own chart puts on the remaining buildout. The headline states a figure the body's arithmetic contradicts: a reader who adds the deferral to the build finds more deferred than built. |
| 18 Dec 2026 | Oracle capex (held draft) | `head-1` | The lede sentence logged yesterday is unchanged: "vendor financing that Semafor reported comes from Nvidia", and "the chipmaker behind it are both financing the build". Semafor reported a $15.7 billion equipment facility, undrawn at 30 November per the 10-Q; Oracle's $25 billion of contracted vendor financing is not attributed to Nvidia by anyone. The headline was rewritten, the sentence the headline rests on was not. |
| 18 Dec 2026 | Shader guide (parked) | `img-4` | The caption still reads "published by Activision", the fix logged yesterday. The draft is parked on the hub condition, so this is the thing to do while it waits. |
| 18 Dec 2026 | FTC Google settlement (live, 17 Dec 09:59 IST) | 4.14 | "In November we wrote about California's executive order on an AI emergency shutoff". That post is dated 12 December 2026 and opens by saying Newsom signed the order on 11 December 2026. Nothing we published on it was in November. The link is right and the date in front of it is wrong. |
| 18 Dec 2026 | FTC Google settlement (live) | sources file | Four of the article's specific claims are not in the pasted passages: the April 2025 notice update, the order's requirement to "implement a program" to comply with the COPPA Rule, Chris Phillips' title, and Guided Learning running "in AI Overviews and AI Mode". All four are in the live pages, which were fetched and read, so the copy is right and the sources file is about half the release (3,301 characters pasted against 6,772 live). A clean gate over a partial paste is not a cleared piece. |
| 18 Dec 2026 | GPU kill switch (published 19:30) | attribution | McGuire was quoted as saying the technology "may not be reliable" and "cannot substitute for export controls". Those are Reuters' words for his point; his own sentence is the "eggs into the chip tracking basket" one. Fixed before the slot by unquoting the paraphrase and naming it as Reuters'. A quotation mark is a claim about who said the words. |
| 18 Dec 2026 | GPU kill switch (published 19:30) | `img-2` | The alt said "total rack power of 1.30 megawatts"; the overlay in the picture reads "Total Superpod Power". One word, and the alt otherwise matched the image: the racks, the BMC/GPU/SWITCH tabs, the workload ring, 1.30 MW. |
| 18 Dec 2026 | GPU kill switch (published 19:30) | editor-standards 3 | The focus keyword "GPU kill switch" was in the title and the labels but not the lede or an H2. Fixed with one clause in the lede; the keyword check is still not in the runner. |
| 18 Dec 2026 | GPU kill switch (published 19:30) | `slot-1` | The slot line read "this is tonight's slot and it is live", before it was live. A queue that reads the slot field could take that as already published and skip it. Now "the slot is confirmed". |

## 6. What the Editor must change

The standards editor does not rewrite and does not publish. These go back to the editor,
in this order, because they are live now:

1. **Oblivion Remastered performance fix**: replace the hero with an image of the subject.
   The obvious candidate is Digital Foundry's own frame-time comparison, credited and
   linked to the review, or Oblivion Remastered key art from Bethesda's press page. Delete
   the caption's causal claim ("limited by the processor on most PCs") or move it into the
   body with the sentence it came from. Add the freshness line. Scope "most PCs" to the two
   machines that were tested.
2. **Stutter guide**: replace the hero with a screenshot of the Steam or NVIDIA overlay's
   frame graph, taken by us and dated in the caption, or an official Steam overlay image
   from Valve's documentation. Delete "A graphics card is one half of the picture." Add the
   sentence that says the advice comes from vendor documentation and was not tested on our
   own hardware, or test it and name the rig.
3. **Metroid Ravenous page**: add the key art from the Nintendo store listing or press
   page, credited and linked, so the page has an image and an `og:image`. Turn the Sources
   paragraph into the Sources H2 with dates.
4. **All three**: the page-level defects in 4.2 to 4.5 are the blog template and the blog
   settings, not the copy. The header, the H1, the byline, the About page and the
   homepage list need the app owner, and until they are fixed every new piece ships with
   them.

### 17 December, second run: the three drafts in hand

None of the three is published. The script passes all three; what follows is what the reading
found, in the order to fix them.

**Oracle capex (held, ready 17 Dec 08:55 IST).** Two blocks, one minor.

1. `head-1`: scope the headline and the lede sentence to the facility and to what has
   actually happened. Semafor has a $15.7 billion equipment facility that is Nvidia's, and the
   10-Q says it is undrawn. "Oracle AI Capex: Semafor Says Nvidia Backs a $15.7B Facility" is
   60 characters, keeps the focus keyword, and states neither more nor less than the sources.
   Any wording is the editor's, but the headline cannot say Nvidia funds the build while the
   body says the facility is committed and unspent.
2. `img-4`: delete "the company added the split between them this quarter", or cite the
   sentence that says the disclosure is new. The chart itself carries the "about half" clause,
   so that half of the caption stays.
3. Minor: the lane-link sentence describes a finding the linked post does not make. Describe
   the post's own point (the harness runs inside the customer's AWS account, and data stays in
   the account boundary) and keep the capacity point as ours.

**Decepticon (held, ready 17 Dec 08:05 IST).** One block, one fix.

1. `voice-1`: the five first-person singulars become we, our or the plain passive. Nothing
   else in the draft changes on this run: every figure matches the pasted passage it cites,
   the benchmark is labelled the project's own, the Terminal quote is verbatim, and the
   screenshot is the project's own sample workspace, credited and linked.
2. `read-2`: "readings from 13 to 16 December" becomes "three-hourly windows from 13 to 16
   December", because the tracker's daily row for 16 December is flat and partial.

**Shader guide (draft, parked at slot: none on 18 December).** No block. Two conditions, and the
park is the first of them: the guide does not take a slot until the competing page is resolved.

1. `img-4`: drop "published by Activision" from the caption, or move the publisher into the
   body with a source.
2. The hub condition, which belongs to the editor and the guides reporter: the live stutter
   guide already carries a shader H2 and a shader step, so this guide and that page compete
   for one query. The guides handover names what to cut and which lane-registry row moves, and
      that change has to land with the publish rather than after it.

### 18 December: what the editor did, and what is left

**Cleared. The Decepticon draft can run.** The five first-person singulars are gone, the
tracker sentence now says "every three-hour window" and notes the flat partial daily row, and
a new paragraph reconciles the two readings of 16 December (16,759 from the tracker against
The Terminal's 17,201) instead of leaving a reader to find the disagreement. Every figure was
re-checked against its pasted passage on 17 December and nothing else changed.

**Oracle capex. Still blocked, on the headline and the lede.** The caption clause and the
lane-link description were fixed, and the headline no longer says Nvidia funds the build, but
the replacement headline puts a new figure in front of the reader: $90 billion is the floor of
the fiscal 2027 guidance, while the piece's own numbers defer $110 billion of a build the
chart sizes at ~$220 billion. "Oracle AI Capex: Customers and Vendors Defer $110 Billion" is
57 characters, keeps the focus keyword, and is the figure the body actually establishes; a
headline with no figure in it also works. The lede sentence from yesterday's block is
unchanged and still needs its scope: Semafor has a $15.7 billion facility, not Oracle's $25
billion of contracted vendor financing, and the 10-Q says the facility is undrawn.

**Shader guide. Parked correctly, one fix outstanding.** The slot is cleared, which is what
the hub condition asked for. Two things while it waits: the caption still says "published by
Activision", and the parking note says no slot until "the guides handover names what to cut",
which it already does (section 3, the stutter guide's shader H2 and the lane-registry row).
The condition is really that the editor makes that cut and moves that row.

**Both held drafts carry a ready date of 17 December.** On 18 December that reads as a stale
assignment to anything that reads the slot field. Say "held since 17 Dec", or give today's
readiness, so the queue cannot mistake it for a date.

**The FTC piece is live and needs two corrections.** "In November we wrote about California's
executive order" is wrong twice over: our post is dated 12 December and the order was signed
on 11 December. And its sources file should carry the passages the article leans on, so a
refresh does not have to re-fetch to prove them.

## 7. Open questions

- **Who is the author?** Nothing on the site names one. A byline needs a name and an About
  page behind it, and that is the owner's decision, not the desk's.
- **The template contradicts the bar.** Resolved 17 December 2026: `editor-standards.md`'s
  template no longer opens the body with `# <title>`, so it agrees with rule 3 and with
  `shape-2`. The title lives in the publish field, where the publish path already reads
  it.
- **Guides and news are held to different floors** (900 against 800 words). The Metroid
  page carries the Guide label and 847 words by the checker's count of the published body,
  which passes as news and fails as a guide.

**7.4 `img-3` and publisher art (17 December 2026, guides reporter).** The runner demanded a
licence word in every caption, which publisher art cannot honestly carry and which the
owner's decision in 2.1 removed: publisher art is credited and linked, and no piece waits on
asset terms. The rule now passes a caption that names the rights holder and the page, and
keeps the licence requirement for Wikimedia/Commons files, where the licence is the credit.
`tests/standards-check-image.test.js` pins both halves. **Confirmed by the standards editor,
17 December 2026**, and implemented in `scripts/desk/standards-check.cjs` with two cases in
`tests/desk-standards.test.js` (publisher art with a link and no licence passes; a Commons
file without its licence blocks).

