---
slot: none
slot_note: published 17 December 2026 at 09:59 IST as "Gemini on by Default: FTC's $1 Billion Google
  Settlement" (https://blogsmithai.blogspot.com/2026/12/ftc-makes-google-pay-1-billion-over.html).
  The slot is cleared so a stale date cannot be read as a pending assignment.
title: Gemini on by Default: FTC's $1 Billion Google Settlement
title_note: published as "FTC Makes Google Pay $1 Billion Over Gemini Defaults", retitled at 10:11 IST to "Gemini on by Default: FTC Makes Google Pay $1 Billion", then corrected at 10:23 IST to "Gemini on by Default: FTC's $1 Billion Google Settlement" because the order is stipulated and awaits the judge - URL unchanged throughout; see the SEO handover
focus_keyword: Gemini on by default
labels: AI
sources: 3 fetched 17 Dec 2026, passages pasted in 2026-12-17-0930-ftc-google-gemini-children.sources.json
claim_gate: passes; every figure is quoted from a pasted passage, complaint and order kept apart
internal_link: https://blogsmithai.blogspot.com/2026/12/california-orders-ai-emergency-shutoff.html - what a regulator can order versus what a legislature must pass
image: Google's Search experience admin panel for a school account, from Google's 16 December post on the controls, hotlinked from storage.googleapis.com - replaced the Wikimedia classroom photograph at 11:41 IST on 17 December after the user flagged it
word_count: about 1,050 in the body
kill_if: Google's statement contradicts a term of the order, or the order text turns out to be a secondhand summary, before the slot
subject: The FTC's $1 billion COPPA settlement with Google over Gemini defaults for children under 13
image_subject: Google's Search experience setting for a school account, the control the order requires
---

**Google will pay a record $1 billion to settle Federal Trade Commission charges that it turned Gemini on by default for children under 13 without clearly notifying parents or getting their consent. The FTC filed a complaint and a stipulated final order on 16 December in the Northern District of California, by a 2-0 vote. Nothing binds Google yet: a stipulated order carries the force of law only when the district judge approves and signs it, so everything below is what the proposed order requires.**

![Google's Search experience admin setting for a school account, showing four options: Standard, Enhanced learning (beta), Web and Blocked](https://storage.googleapis.com/gweb-uniblog-publish-prod/images/Search_Experience_Keyword_Hero.width-1200.format-webp.webp)

Image: Google's Search experience setting for a school account, from its [16 December post on the controls](https://blog.google/products-and-platforms/products/education/ai-products-controls/).

*Checked 17 December 2026: the FTC's release and the order terms it quotes, Google's own post on the controls, and the BBC's account of the school reaction. Nothing here was tested by us; the order's terms come from the FTC's text and the controls come from Google's description of what it will build.*

## What did the FTC allege?

The complaint alleges that Google turned its Gemini chatbot, and the Gemini-powered chatbot feature it layered into Search, on by default for children under 13 without adequately notifying parents and schools or obtaining their consent ([FTC press release, 16 December 2026](https://www.ftc.gov/news-events/news/press-releases/2026/12/ftc-will-require-google-pay-record-1-billion-settle-charges-it-violated-childrens-privacy-law)). The $1 billion penalty, the FTC says, is "the largest amount ever obtained for a violation of the Children's Online Privacy Protection Rule."

Three allegations carry the case. The first is the rollout itself: in May 2025 the company "pushed out the same version of its Gemini chatbot that it deployed to teens without including any additional safeguards", in a race for users in a segment its competitors had not targeted, and it ignored warnings from employees and dropped its own plan to build a version trained for under-13s first. The second is the notice: Google updated the COPPA notice parents see in April 2025, but the FTC says it "failed to clearly tell parents that Google's Gemini chatbot would be turned on by default", burying a few oblique references behind "show more" buttons, and telling existing account holders only in an email that "never explicitly indicated the service would be turned on by default". The third is the product shape: the chatbot could be switched off, but the Gemini-powered Search AI mode "cannot be disabled by parents or schools."

The complaint also says Google's own internal testing showed the version rolled out to under-13s would answer questions on "vaping and sexual encounters". That is an allegation in a complaint, not a finding.

## What does the proposed order require?

Five terms matter to anyone building with these products. Not tested here; this section follows the FTC's text, and the controls Google describes are Google's own account of what it will build.

1. The $1 billion penalty, and a search service that "does not include any SI-powered chatbot modes to users under the age of 13". SI is the FTC's own abbreviation in its text, short for super intelligence; the rest of this piece says AI.
2. Parental controls "that allow parents to turn Gemini on and off".
3. A control for parents and schools to choose "Google Search Web mode, a version of Google Search that does not include any Gemini-powered chat services", and a bar on Google "charging higher prices or otherwise retaliating against parents or schools who choose Google Search Web mode".
4. Deletion of personal information collected from a child through Gemini, unless Google has notified and obtained parental consent to keep it, or where deletion is managed by schools.
5. A compliance programme for its conversational AI services, plus a bar on misrepresenting how far those services are made for children or how far its parental controls reach.

## Why Gemini on by default was the charge

A default is a decision made on someone else's behalf, and COPPA treats a material change in how a service collects or uses a child's data as needing fresh notice and verifiable parental consent. Turning on a chatbot that invites a child to type freely is such a change, and the FTC's case is that Google made it quietly. The order's remedy follows the same logic: it does not ban the feature, it moves the switch to the parent or the school.

The distinction between the two Search products is the part builders should read twice. Gemini as a chatbot could be turned off. Gemini inside Search could not, and that is the version that sits on a school laptop where search is not optional.

## What does Google say?

Google published its own account the same day, and it describes the same controls from its side: "In the coming months, K-12 school administrators globally can choose a version of Search that does not have AI Overviews, AI Mode, or Lens, but that includes the Web, Images, Videos, News, and Books tabs", with parents able to do the same at home through Family Link ([Google, 16 December 2026](https://blog.google/products-and-platforms/products/education/ai-products-controls/)). Chris Phillips, Google's vice-president and general manager for education, wrote that "the choice to enable these features will belong to schools", and that Gemini "will be off by default for schools."

Google's post does not dispute the penalty or the complaint's account, and it does not mention either. It also keeps a position the order does not remove: that student-appropriate AI features in Search help students learn, with Guided Learning now being piloted inside AI Overviews and AI Mode.

The pressure that produced the change is worth recording. The BBC reports that about 1,000 Google workers signed a petition asking the company to let schools use Search without AI features, after an earlier announcement implied that schools banning AI would lose access to Search, and that Los Angeles Unified, one of the largest US districts, had already restricted AI use in its schools ([BBC, 17 December 2026](https://www.bbc.com/news/articles/cr782p8756ggo)). Neither the FTC's release nor Google's post mentions the petition.

## What does this mean if you ship AI to children?

Three things change for anyone building a product that a child might touch.

Defaults are now the risky part of the design, not the feature. A feature a parent can switch off is defensible; a feature switched on for a child who cannot consent is the fact pattern in this complaint. Ship the off switch first, and put it where the parent or the school administrator actually is.

Notice has to be specific. The FTC's criticism was not that Google failed to mention AI somewhere in a notice. It was that the notice referenced Gemini obliquely, behind a click, and that the email to existing account holders never said the service would be on by default. If your onboarding says "and other services", you have written the sentence this case is about.

The version that cannot be turned off is the one that gets a regulator's attention. Google could point to a parental control for Gemini and still lost on Search, because Search's AI mode had no such control. If your product puts a model inside something a child must use, the control has to cover that path too.

## What happens next?

The order needs the judge's signature before any of it binds Google, and the FTC's note is explicit that a stipulated order carries the force of law only then. Until it does, the terms are what the parties agreed to propose, and the dates Google gave are deliberately loose: "in the coming months". The pieces to watch are whether the court approves the order as filed, what the Search Web mode looks like for a signed-in school account, and whether the price-and-retaliation bar survives contact with education licensing.

There is a wider pattern here that this blog has covered from the state side. In November we wrote about [California's executive order on an AI emergency shutoff](https://blogsmithai.blogspot.com/2026/12/california-orders-ai-emergency-shutoff.html): a governor ordering agencies to define when a model must be switched off, which is a rule about capability. This is the other kind of regulation, and the older one: a consumer-protection agency using an existing statute about children's data to change a product's defaults. One needs new law to bite. The other did not.

## Sources

- FTC, "FTC Will Require Google to Pay Record $1 Billion to Settle Charges it Violated Children's Privacy Law by Turning its Gemini Service on by Default for Children", 16 December 2026, https://www.ftc.gov/news-events/news/press-releases/2026/12/ftc-will-require-google-pay-record-1-billion-settle-charges-it-violated-childrens-privacy-law - the penalty, the order's terms, the 2-0 vote, and the note on when a stipulated order takes effect.
- Google, "Providing schools and parents controls for AI products", Chris Phillips, 16 December 2026, https://blog.google/products-and-platforms/products/education/ai-products-controls/ - the K-12 Search option, Family Link controls, and Gemini off by default for schools.
- BBC, "Google to pay record $1bn over 'pushing' AI tools on children and schools", 17 December 2026, https://www.bbc.com/news/articles/cr782p8756ggo - the employee petition, the Los Angeles Unified restriction, and the earlier school announcement.
