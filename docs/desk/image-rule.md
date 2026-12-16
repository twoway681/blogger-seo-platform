# Images: the rule that came out of tonight's failure

**The change (17 Dec 2026, first entry in the daily-change loop).** The desk published an
evergreen page with no image at all and two pieces whose heroes were stock photos of
hardware unrelated to the subject. Nothing in the process asked the question, so it went
live and the reader caught it. What follows is the rule, and the check that asks it.

## The rule

0. **The first block of a piece is a paragraph, not an image.** The image goes after the
   opening paragraph. Two reasons: the homepage excerpt takes the post's opening block, so an
   image-first piece publishes a caption fragment as its summary, which reads as a broken
   blog; and a reader arriving from search should get the sentence that says what the story
   is before the picture.
1. **A post or an evergreen page with no image of its subject does not pass the desk.**
   Not "should have" - does not pass.
2. **Use the publisher's own media, in this order:**
   1. The publisher's press or newsroom page (Nintendo, Xbox Wire, PlayStation Blog, the
      developer's press kit).
   2. The official store listing's own images - Steam's media assets on the store page,
      the console store listing - credited to the publisher and linked to the page they
      came from.
   3. Our own card (`docs/desk/cards/make-card.py`) only as the last resort, never as the
      default.
3. **Never** lift art from a fan site, an aggregator or a reseller, and never crop a
   publisher's image to remove its logo.
4. **Caption every image** with what it shows and where it came from: `Image: Nintendo,
   from the Nintendo store listing.`
5. **Alt text describes the image**, it does not repeat the headline.
6. Keep a local copy of every image used in `posts/img/` and record its source URL in the
   handover, so a CDN change is a repair and not a loss.

## The check

Before a piece is called ready, answer these three, in writing, in the handover row:

- Is the first block a paragraph, with the image after it?
- What is in the image, and is that the subject of the piece?
- Whose image is it, and which page did it come from?
- Does the caption name the source, and does the alt text describe the picture?

## Where it went wrong on 16 December

| Page | What shipped | What was wrong |
| --- | --- | --- |
| Metroid Ravenous evergreen | no image | nothing asked for one; every share was a bare link |
| Oblivion news | Sapphire Radeon HD 5570 (Wikimedia) | hardware from 2010 in a piece about a 2026 game, and the caption asserted a cause the piece never sourced |
| Stutter guide | MSI RTX 2080 (Wikimedia) | a card on white in a piece about reading a frame-time graph, with no graph in it |

Fixed for Metroid on 16 December 2026: Nintendo's store listing key art, captioned and
linked, alt text describing the picture. The other two are queued in the standards audit.
