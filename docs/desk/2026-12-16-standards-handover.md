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

## The runner has tests

`tests/desk-standards.test.js`, ten cases, `node --test tests/desk-standards.test.js`. They
exist because the runner blocked a correct alt text on an apostrophe and taught a writer to
write worse alt text. Every case is a way the checker could punish good writing: an
apostrophe or a `>` inside an alt, a "Photo by" credit, a long freshness sentence, a
descriptive heading that is not an instruction, a numbered markdown list that has to stay
numbered. Add a case with every rule.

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
