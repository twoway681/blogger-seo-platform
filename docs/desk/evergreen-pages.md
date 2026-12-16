# Evergreen game pages

The owner approved this model on 16 December 2026, after the GamingBible read
(`docs/desk/what-to-copy-from-gamingbible.md`). One page per game, updated in place, so a
single URL keeps owning "release date, platforms, editions" instead of a new post every
time something moves.

Three limits from the approval, in the owner's words: start with three games picked on
evidence, never a second page for the same game under a different headline, and the
evergreen page carries the news as updates rather than the news post carrying a summary of
the page.

## The register

| Game | Page | Status | Tracks |
|---|---|---|---|
| Metroid Ravenous | https://setveguides.blogspot.com/2026/12/metroid-ravenous-release-date-platforms.html | Live, 16 Dec 2026, publish-time score 98/100 | Release date (28 Jan 2027), platform (Switch 2 only), editions, Special Edition contents, amiibo, Nintendo Switch Online, the 7 Jan Direct, price and pre-order once confirmed |
| Forza Horizon 6 on PS5 | not built yet | Approved, next | 26 Jan 2027 port date, editions, price, what carries over |
| Vampire Survivors: Final Update (Terraria) | not built yet | Approved, third | February 2027 window, platforms, price, what the update contains |

Picks were made on two tests: Google autocomplete showed the query intent, and the
publisher's own page confirmed the date. The two games that failed are written up in the
GamingBible doc: GTA 6 on PC (no official announcement, only reports) and the KOTOR remake
(no date, and the 2027 window was retracted).

## Every fact carries its source inline

A release date with no citation makes an evergreen page worse than no page. On the Metroid
page every claim links to the Nintendo page that states it: the US store listing for the
date, platform and Special Edition contents, the UK game page for the rating, modes and
online features, and Nintendo's own news post for the Direct. The claim gate runs on it
like any other post, with those pages pasted in as source text.

## The re-stamp rule

- The visible line at the foot of the page ("Checked 16 December 2026") moves **only when a
  fact changes**. Not for a typo, not for a re-read that found nothing.
- A page whose facts moved and whose date did not is the failure this rule exists to
  prevent. The date is the page's credibility.
- When the date moves, the entry below gets a line saying what changed.

## Update history

| Date | Change |
|---|---|
| 16 Dec 2026 | Page created. Date, platform, editions, Special Edition contents, amiibo, online features, rating, modes, the 7 Jan Direct. No price published by Nintendo yet, so none is stated. |

## How to update a page, until the app can

The app publishes a new post and has no route that updates a published one (asked for, not
built). Until it exists, updates happen in the Blogger editor:

1. Open the post, Compose view.
2. Edit the section that changed. To add a paragraph, put the caret at the end of the block
   above it and paste the new paragraph, then link the phrase through the editor's own link
   dialog - a synthetic paste drops anchors, the link dialog keeps them.
3. Post settings, "Published on": set the date the facts changed.
4. Add a line to the update history above.
5. Check the live page afterwards: the BreadcrumbList JSON-LD and the "Filed in the gaming
   lane" line must both still be there.

The app's ledger will only ever hold the original publish, which is why the history lives
here.

## Owed on the Metroid page

- **No hero image.** The page scores 98/100 and the only failing check is the image, which
  also leaves `og:image` on the blog default. It needs a licensed photo (Wikimedia, credited)
  or the publisher's own key art with a clear credit, and that is a decision, not a default.
- **Price and pre-order** are the next facts to land, most likely at the 7 January Direct.
