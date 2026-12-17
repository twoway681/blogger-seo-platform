# The daily review: numbers in, one change out

Standing instruction from the owner, 16 December 2026: both companies should get better
every day. This file is the mechanism that makes that checkable rather than felt. The rule
behind it: a desk that cannot point at a file that changed today did not improve today.

## What the evening run supplies

The analyst's evening run opens the review, and it owes numbers, not impressions of the day.
One file per day at `docs/desk/reviews/YYYY-MM-DD.md`, written by 21:00 IST so the 07:45
meeting can act on it.

Required, per post published that day:

| Field | Why it is required |
| --- | --- |
| Slot and URL | Which post, at which time, so a change can be tied to a slot |
| SEO score at publish | The number the ledger recorded, not a re-score |
| Impressions, clicks, CTR, average position | From Search Console for the period it actually covers, with the data state |
| The date range the numbers cover | A post published at 20:08 has almost no reporting window that night; say so instead of printing a zero as a result |
| What underperformed, and the number that says so | One sentence, with the figure in it |
| What the numbers cannot yet say | The honest gap: too new to report, no impressions yet, no query data |

The status vocabulary is the report's, from `docs/performance-report.md`: `measured`,
`measured zero`, `no data yet`, `partial (fresh)`, `not instrumented`, `not applicable`,
`manual read`, `no source`. A number without a status is not a number this desk acts on.

## What the morning meeting does with it

One change to the desk's own machinery, chosen from what the numbers showed:

- a rule added to `editor-standards.md` (a check that would have caught today's miss),
- a fix to a draft template,
- a change to a slot time, with the traffic or indexing number that argues for it,
- a different source in the trend scan, if the scan missed what the day was actually about,
- a change to the publish payload (image size, internal-link placement, sources format).

The change is committed the same day, dated, with one line saying the problem it solves. The
test a stranger applies: open the file, and see what is different about how the desk works
today versus yesterday.

**If the numbers do not support a change, the review says "no change today" and gives the
number that says so** - a post too new for Search Console to report is a reason, and a week
of that is a verdict on the desk, which is the point. Silence is not an option, and neither
is a change invented to fill the row.

**What does not count**, and will be rejected at the weekend: a status report, a plan, "we
will focus more on X", a rule restated that already existed, or a change with no number
behind it.

## The log

One row per day in `docs/desk/plan-ai.md` §8. The row names the number that drove the change,
the change itself, the file it changed, and the problem it solves. Rows are never edited
after the day; a change that turned out wrong is reverted by a later row that says so.
