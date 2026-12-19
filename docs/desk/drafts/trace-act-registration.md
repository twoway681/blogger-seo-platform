---
slot: 2026-12-19T09:30+05:30 - Saturday morning, the fallback the plan named for the comparison's slot
title: TRACE Act: AI Model Downloads Would Need a Verified Identity
focus_keyword: TRACE Act
search_description: The TRACE Act would make platforms collect a verified identity from anyone downloading a covered AI model, with fines up to $50,000 per download.
labels: AI, Policy
sources: 1 fetched 19 Dec 2026, the whole bill text pasted in trace-act.sources.json
claim_gate: passes locally; every figure is quoted from a pasted passage
internal_link: https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html - where the compute an agent runs on actually sits, and who hands out the weights; stand-in, no explainer page is live
image: Our own capture of the Congress.gov bill page for H.R.11301, taken 19 December 2026, committed to the repo and served from the raw URL (no expiry), linked to the page it came from
word_count: 966 in the body; the checker counts the whole file
kill_if: A committee prints a substitute text, or the bill is reported with a different registration trigger, before the slot
subject: H.R.11301, the TRACE Act, which would require registration before a user can upload or download a covered AI model
image_subject: The Congress.gov bill page for the TRACE Act, H.R.11301, showing its sponsor, committee and Introduced status
---

**The TRACE Act would fine a platform up to $50,000 for every download it lets through without registering the user. H.R.11301, introduced on 9 December by Representative Josh Gottheimer with Mr. Moolenaar, would require any US platform that hosts AI models for download to collect a verified identity first, from the person downloading and from the person uploading. It was referred to the Energy and Commerce Committee the day it was filed. No hearing is scheduled and no vote has been taken.**

![The Congress.gov page for H.R.11301, showing the sponsor, the committee, the latest action and the tracker reading Introduced.](https://raw.githubusercontent.com/twoway681/blogger-seo-platform/main/docs/desk/assets/congress-hr11301-2026-12-19.png)

Image: Congress.gov, the [bill page for H.R.11301](https://www.congress.gov/bill/119th-congress/house-bill/11301/text) as it appeared on 19 December 2026. The page records one action for the bill: referral to the House Energy and Commerce Committee on 9 December 2026, and the tracker reads Introduced.

## What would the TRACE Act require before a download?

Within a year of enactment, the Secretary of Commerce, acting through the Office of Information and Communications Technology and Services, would have to require covered platforms to collect and maintain registration information before a user may upload or download a covered model.

From a downloader: name, country, affiliation, a verified email and phone number, and payment information if applicable. From an uploader, the bar is higher. An individual would have to supply a government ID. An organisation would have to supply documentation of its legal formation, its employer identification number if it has one, and the name and verified identity of each beneficial owner.

The information may only be used to comply with the section. A platform may not sell, license, rent or trade it, may not use it to target advertising, may not build a profile from it, and may not use it to train or improve an AI model. It has to be encrypted, kept under safeguards issued by the Secretary in consultation with NIST, and deleted no later than two years after the user's account was last accessed. A breach must be reported to each affected user and to the Secretary within 30 days of discovery.

## Which models would be covered?

The definition is narrow. A covered model is a foundation model, AI agent or tool developed or provided by a foreign entity of concern, or derived from one. For a foundation model, the number that decides whether it is covered is not in the bill: it is covered if it sits at or above a parameter threshold the Secretary would set within a year and update at least annually, or if the Secretary designates it, or if the uploader declares it was trained, tuned or marketed for a covered use. An AI agent or a tool needs no threshold at all, because the parameter test attaches to foundation models only: origin alone covers it.

Covered use means an offensive cyber operation, or the development of a chemical, biological, radiological or nuclear weapon. Derived from is defined to include fine-tuning, distillation, merging, quantizing or any other modification of the weights.

That structure puts the scope of the whole regime into a rulemaking. A bill that named a parameter count would be a fixed target; this one hands the number to the department and reviews it yearly, which is the same instrument Commerce is already using on the export side, where the chip rule reported this week would add location verification to exported GPUs.

## How would it be enforced?

A covered platform in violation would be fined up to $50,000 per violation. A user who knowingly gives false information would be fined up to $10,000 per violation.

There is a safe harbour, and its clock is worth reading. A platform escapes liability for a user's false information, or for a covered model it reasonably failed to identify, if it keeps a written compliance programme meeting standards the Secretary sets by rule, requires registration for each covered model, relies in good faith on what users supply, and, within 10 business days of a user report or of obtaining actual knowledge from a model card or repository description, either requires registration for access or removes the model.

## What would it not do?

Three rules of construction narrow it. Nothing in the section authorises denying access to a user who complies, requires registration for any model that is not a covered model, or requires a platform or the Secretary to review and approve a model before it is uploaded.

The bill also forbids platforms from demanding more information than the section lists, which closes the obvious route of turning a registration requirement into a data-collection business.

## Where does the TRACE Act go from here?

Nowhere yet. The Congress.gov record shows one version of the text, introduced on 9 December 2026, and a single action: referral to Energy and Commerce. There is no markup, no companion listed on the bill page, and no floor time.

That is the ordinary life of a bill in its first week, and it is also why the piece is worth reading now rather than at a vote. The mechanism it would build, an identity check at the point where weights leave a platform, is the part that would outlast this Congress. Weights travel as files. [The post on where an agent's compute actually sits](https://blogsmithai.blogspot.com/2026/12/claude-agents-now-run-inside-aws-what.html) follows the same path from a model card to a server, and that path is what a registration requirement would put a gate on.

## What to watch

- **The parameter threshold.** Until Commerce issues it, whether a given open-weights release is covered cannot be known from the text. That rulemaking is the real policy.
- **The 10-business-day clock.** Platforms have to act on a user report about a model's own documentation. Watch whether the compliance burden argument lands on that number rather than on the fines.
- **A companion bill.** A House bill with two sponsors and no Senate text is a message as much as a law. A companion would be the signal that it is meant to move.
- **The definition of foreign entity of concern.** It is imported from the Surface Transportation Act's supply-chain provisions, not written here, so its scope is already settled elsewhere.

Checked 19 December 2026: the Congress.gov bill page and the introduced text of H.R.11301, read whole (one version listed, one action recorded); the sponsor and referral lines on the same page; and the definitions in section 2(f) that set what a covered model and a covered use are.

## Sources

- Congress.gov, "H.R.11301 - TRACE Act, 119th Congress (2025-2026)", introduced in House 9 December 2026. https://www.congress.gov/bill/119th-congress/house-bill/11301/text - "To require covered platforms to collect and maintain registration information from users who upload or download certain artificial intelligence models, agents, and tools, and for other purposes"; sponsor "Rep. Gottheimer, Josh [D-NJ-5] (Introduced 12/09/2026)"; latest action "House - 12/09/2026 Referred to the House Committee on Energy and Commerce"; "There is one version of the bill."
- The same text, Sec. 2(a): "Not later than 1 year after the date of the enactment of this Act, the Secretary, acting through the Office of Information and Communications Technology and Services, shall require a covered platform to collect (before a user may upload or download a covered model) and maintain the following information: (1) With regard to a downloader of a covered model, the name, country, affiliation, and verified email and phone number, and payment information (if applicable). (2) With regard to an uploader of a covered model - (A) for an individual, a government ID; and (B) for an organization - (i) documentation of the legal formation or registration of that organization (such as articles of incorporation or a certificate of formation or the foreign equivalent); (ii) the employer identification number of that organization, if applicable; and (iii) the name and verification of the identify of each beneficial owner."
- Sec. 2(b): "A covered platform may not sell, license, rent, trade, or otherwise transfer registration information to any third party, including a data broker, for monetary or other valuable consideration"; "A covered platform may not use registration information, or any information derived from registration information, to - (A) target advertising; (B) build a profile of a user for any purpose unrelated to compliance with this section; or (C) train or improve an artificial intelligence model"; "A covered platform shall delete registration information relating to a user not later than 2 years after the account of the user on the platform was last accessed"; "Not later than 30 days after discovering unauthorized access to registration information, a covered platform shall notify each affected user and the Secretary."
- Sec. 2(c): "Not later than 1 year after the date of the enactment of this Act, the Secretary, acting through the Office of Information and Communications Technology and Services, shall issue the total parameter levels that constitute a covered model and shall update such levels not less frequently than annually."
- Sec. 2(d): "A covered platform in violation of this section shall be fined up to $50,000 per violation"; "Any user that knowingly gives false information under this section shall be fined up to $10,000 per violation"; the safe harbour requires that "Not later than 10 business days after the platform receives a report from a user, or after the platform obtains actual knowledge that information accompanying a model indicates that the model is a covered model, the platform requires registration for access to the model or removes the model from the platform".
- Sec. 2(e): "Nothing in this section may be construed as - (1) authorizing the denial of access to a user that is in compliance with the requirements of this section; (2) requiring registration to access any model, AI agent, or tool that is not a covered model; or (3) requiring a covered platform or the Secretary to review or approve a covered model, AI agent, or tool before it is uploaded or otherwise made available."
- Sec. 2(f)(5): "The term 'covered model' means a foundation model, AI agent, or tool that - (A) is - (i) developed or provided by a foreign entity of concern; or (ii) derived from a foundation model developed or provided by a foreign entity of concern; and (B) in the case of a foundation model - (i) has a total number of parameters, including as combined with any adapter, merger, or other modification, at or above the level determined by the Secretary under subsection (c)(1); (ii) is designated by the Secretary under subsection (c)(2); or (iii) the uploader declares was trained, tuned, or marketed for a covered use."
- Sec. 2(f)(7): "The term 'covered use' means an offensive cyber operation or the development of a chemical, biological, radiological, or nuclear weapon."
