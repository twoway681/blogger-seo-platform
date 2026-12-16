# The gaming lane

The blog's second lane, opened on 16 December 2026 at the owner's request. The AI lane
stays exactly as it is: its posts keep their label, their hub page and their links, and
nothing in this document changes them.

## What a lane is here

A lane is one Blogger label, one hub page and one set of rules. It is declared in
`server/links/hubs.js` (`LANES`), not inferred, so adding one is a data change:

| | AI lane | Gaming lane |
|---|---|---|
| Label | `AI` | `Gaming` |
| Hub page | `AI hub` | `Gaming hub` |
| Lane line in the body | "Filed in the AI lane." | "Filed in the gaming lane." |
| Hub sections | Safety/policy, models/pricing, agents/tooling | Releases, platforms/stores, hardware/performance, policy/ratings |

A post joins a lane by carrying the label. The publish path writes the lane line and the
link to the hub page; the hub page is rebuilt from the lane's posts every time one of
them publishes, and it is created automatically the first time a gaming post goes out
(`finalizePost` in `server/routes/api.js`).

## The two halves

1. **News** fills the 09:30 and 19:30 slots with the same discipline as the AI posts:
   real sources fetched and cited, the claim gate passing before publish, an image with
   credit after the lede, the hub line, and the sources block at the end.
2. **Guides** are the evergreen half: one durable page per beginner question, built to
   be quoted by an AI answer as much as to rank. They are not slot-driven. A guide
   publishes when it is sourced and gated, not to fill a morning.

## The rule that makes them compound

Every gaming news post carries one in-body link to the guide that explains its subject,
and every guide links back to the news posts that illustrate it.

It is wired into the publish path, not left to memory: `server/links/lane-links.js` reads
the guide registry (`data/lane-guides.json`), matches a news post's subject against each
guide's `subjects`, and records a `lane-internal-link` check on every publish - pass when
the link is there, warn when a guide covers the subject and the post does not link to it,
and warn when no guide covers the subject yet (which is the signal to write that guide).

A guide's row is added to the registry the moment it publishes, with its live URL.

## Why guides are not rushed

The domain is three days old. Nothing in either lane ranks yet, and a guide pushed out to
fill a slot would be the one page on the blog with no sources behind it. A news post
shipping without its guide link is a recorded warning; a guide shipping unsourced is a
wrong page that has to be fixed later.
