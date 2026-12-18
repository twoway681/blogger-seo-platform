---
slot: 2026-12-18T19:30+05:30 - moved from Saturday by the editor on 18 Dec after the Lyria 4 draft missed its 15:00 cutoff; the slot is confirmed
title: GPU Kill Switch: Lutnick Wants Chips That Brick in China
focus_keyword: GPU kill switch
labels: AI, Export controls
sources: 6 fetched 18 Dec 2026, passages pasted in gpu-kill-switch-rule.sources.json
claim_gate: passes locally; every figure is quoted from a pasted passage
internal_link: https://blogsmithai.blogspot.com/2026/12/nvidia-halts-china-chip-shipments-it.html - the halt that started this thread; stand-in, no explainer page is live
image: NVIDIA's Fleet Intelligence artwork from its own technical blog, 1023x576, hotlinked from developer-blogs.nvidia.com
word_count: 1212 in the body; the checker counts the whole file
kill_if: Commerce publishes the rule text and it is narrower than a disablement requirement, or a chipmaker confirms it has been asked for a kill switch before the slot
subject: Lutnick's proposed rule requiring location verification and remote disabling in exported AI GPUs
image_subject: NVIDIA's GPUs in a rendered datacenter row, with the Fleet Intelligence dashboard overlay showing rack power and workload state
---

**Commerce Secretary Howard Lutnick told the Senate Banking Committee on 17 December that his department is drafting a rule requiring chipmakers to put location verification into their chips, which would disable them if they reach China. He described software "like the equivalent of a GPS" that "bricks and shuts down" a chip. No rule text has been published. If it takes the shape he described, a GPU kill switch written into software, where a rack sits becomes a licence condition for buyers of restricted silicon.**

![NVIDIA's rendering of a row of GPU racks with the Fleet Intelligence dashboard overlaid at the right, showing a rack view, a workload distribution ring chart and total superpod power of 1.30 megawatts.](https://developer-blogs.nvidia.com/wp-content/uploads/2026/05/data-center-2-1024x576.png)

Image: NVIDIA, from its [Fleet Intelligence technical blog](https://developer.nvidia.com/blog/introducing-nvidia-fleet-intelligence-for-real-time-gpu-fleet-visibility-and-optimization/). The software on screen reports where GPUs are and what state they are in. It does not disable them; the rule Lutnick described would go further.

## What did Lutnick say the rule would do?

TechCrunch, reporting from the hearing, quoted him: "We are working on a rule to require the chip companies to put in their software — like the equivalent of a GPS in their software — that says when it goes to China, it bricks and shuts down. That's a rule we're working on. I think you'll see that over the next month" ([TechCrunch, 17 December 2026](https://techcrunch.com/2026/12/17/lutnick-says-he-will-require-tech-to-brick-chips-and-gpus-smuggled-into-china/)). A couple of hours later he returned to it, naming Nvidia: "We need to put more power on the companies to protect it. We need better rules … and the rule needs to be, I think, is that Nvidia or companies like it have to put in their software a restriction that it [a restricted chip] can't go to China or it just turns it off" (TechCrunch).

Reuters, in its account of the same hearing, quoted a shorter version and a shorter timeline: "I think we have a rule coming out within the next couple of weeks that will require a chipmaker to put location verification software on their chips", adding that companies would be required to "shut down" their products if they arrive in China ([Reuters, 17 December 2026](https://finance.yahoo.com/news/lutnick-says-chip-tracking-requirement-212758068.html)). Business Insider described the same exchange as a kill switch that fires when "a GPS system detects that a chip is in Chinese territory" ([Business Insider, 17 December 2026](https://www.businessinsider.com/howard-lutnick-remote-gpu-kill-switch-brick-china-2026-12)).

Three things are worth separating. The rule does not exist as text yet: Commerce has published nothing, and none of the reports carries a draft. The scope is wider than Nvidia, on TechCrunch's account: "Lutnick said that this rule was for chip companies at large, not just Nvidia." And none of the reports carries a comment from Nvidia, Intel or AMD on the proposal.

## What would it take to switch a GPU off?

The software already exists in a weaker form. Nvidia's Fleet Intelligence is "an agent-based managed service for continuous monitoring of NVIDIA data center GPUs and CPUs" that covers "inventory and visualization, reporting with alerts and health checks, and integrity with attestation" ([NVIDIA, 11 May 2026](https://developer.nvidia.com/blog/introducing-nvidia-fleet-intelligence-for-real-time-gpu-fleet-visibility-and-optimization/)). Its integrity check uses Nvidia's Remote Attestation Service to confirm a GPU is genuine and its configuration untampered. That is a report, not a switch: it tells the operator and the vendor where hardware is and whether it has been changed.

TechCrunch drew the distinction plainly: "Verifying a product's make, model and location is a long way from bricking the chip should it wind up in China", and noted that "given the cost of GPUs, any false positives from the automatic 'bricking' process would be very expensive" (TechCrunch). A rule that disables hardware on a location signal has to decide what happens when the signal is wrong, and who pays when it is.

## Where would the rule come from?

Congress has a legislative version of the same idea. The Chip Security Act, introduced in May 2025, would require covered chips to carry "chip security mechanisms that implement location verification" before they are exported, reexported or transferred to another country, would require licence holders to report credible information that a product has been diverted or tampered with, and would let Commerce verify "the ownership and location of a covered product" ([Congress.gov, H.R.3447](https://www.congress.gov/bill/119th-congress/house-bill/3447)). It was ordered reported by the House Foreign Affairs Committee on a 42-0 vote on 26 March 2026, and Reuters reports that lawmakers have folded it into the National Defense Authorization Act, which has stalled, with a standalone passage possible.

That is the gap the rule would fill: a bill that mandates location verification, and an administration that says it will require the harder thing, disablement, by regulation.

## Who pays for a kill switch?

The chipmakers do, first. Location verification has to be built into firmware and software, supported across product lines, and defended when it misfires. TechCrunch notes that Intel and AMD also sell export-restricted chips but that "neither of them have publicly discussed location-tracking software like Fleet Intelligence". A requirement that lands on "chip companies at large" reaches them too.

The buyers pay in a subtler currency. If a chip can be disabled on a location signal, the physical address of a rack becomes part of the licence, and a company renting capacity in a third country inherits its provider's compliance as a dependency. That is the layer November's enforcement push already targeted: Business Insider reports that lawmakers cracked down on a loophole that let Chinese companies reach Nvidia-powered compute through data centres in third-party countries such as Malaysia. A customer who bought hardware legally and moves it across a border now has a question the invoice does not answer.

And the hardware itself changes value. A GPU that can be switched off remotely is a different asset from one that cannot, which matters for resale, for insurance, and for any contract that assumes the box keeps working wherever it is plugged in.

Our 17 December post on [Nvidia halting shipments of the chips it was still allowed to sell](https://blogsmithai.blogspot.com/2026/12/nvidia-halts-china-chip-shipments-it.html) covered the vendor's half of this week's export story. This is the government's half: the same policy problem, moved out of the licence and into the silicon.

## What to watch

The rule text, when it appears, will answer four questions the hearing left open. Does it require attestation, which reports location, or disablement, which acts on it? Does it cover new exports only, or hardware already installed? Which destinations trigger it, since the rule as described fires on China and the export rules reach further than that? And who carries the liability for a false positive: the chipmaker that built the check, or the customer whose rack went dark.

Then there is the legislative track. If the Chip Security Act passes on its own, the requirement becomes law rather than departmental discretion, and the assessment Commerce must make of "additional chip security mechanisms" becomes the next place to look. Chris McGuire, a former official Reuters describes as a frequent critic of Lutnick's handling of export controls, cautioned that chip tracking may not be reliable and cannot substitute for export controls; those are Reuters' words for his point, not his. His own words were: "We should not put all our eggs into the chip tracking basket if that technology is not 100 percent foolproof."

Checked 18 December 2026: the Senate Banking Committee's hearing page and Lutnick's written testimony, Reuters' and TechCrunch's accounts of the hearing, Business Insider's report, NVIDIA's Fleet Intelligence blog and the Chip Security Act's page on Congress.gov.

## Sources

- Reuters, "Lutnick says chip-tracking requirement in the works", 17 December 2026. https://finance.yahoo.com/news/lutnick-says-chip-tracking-requirement-212758068.html - "I think we have a rule coming out within the next couple of weeks that will require a chipmaker to put location verification software on their chips"; companies would be required to "shut down" their products if they arrive in China; McGuire: "We should not put all our eggs into the chip tracking basket if that technology is not 100 percent foolproof"; the Chip Security Act folded into the NDAA, which has stalled.
- TechCrunch, "Lutnick says he will require tech to 'brick' chips and GPUs smuggled into China", 17 December 2026. https://techcrunch.com/2026/12/17/lutnick-says-he-will-require-tech-to-brick-chips-and-gpus-smuggled-into-china/ - "We are working on a rule to require the chip companies to put in their software — like the equivalent of a GPS in their software — that says when it goes to China, it bricks and shuts down"; "Nvidia or companies like it have to put in their software a restriction that it [a restricted chip] can't go to China or it just turns it off"; "Lutnick said that this rule was for chip companies at large, not just Nvidia"; "any false positives from the automatic 'bricking' process would be very expensive".
- Business Insider, "A kill switch rule is coming that 'bricks' banned Nvidia GPUs if they enter China, Lutnick says", 17 December 2026. https://www.businessinsider.com/howard-lutnick-remote-gpu-kill-switch-brick-china-2026-12 - the kill switch "bricks and shuts down" the chip when a GPS system detects it in Chinese territory; "In November, US lawmakers cracked down on a loophole that allowed Chinese companies to access Nvidia-powered compute via data centers in third-party countries, such as Malaysia."
- U.S. Senate Committee on Banking, Housing, and Urban Affairs, "Oversight of U.S. Export Controls", hearing of 17 December 2026. https://www.banking.senate.gov/hearings/oversight-of-u-s-export-controls/ - witness: "The Honorable Howard Lutnick, Secretary, Department of Commerce"; written testimony published on the hearing page (it does not mention the tracking rule; the quotes above come from the question period as the outlets transcribed it).
- NVIDIA Technical Blog, "Introducing NVIDIA Fleet Intelligence for Real-Time GPU Fleet Visibility and Optimization", 11 May 2026. https://developer.nvidia.com/blog/introducing-nvidia-fleet-intelligence-for-real-time-gpu-fleet-visibility-and-optimization/ - "an agent-based managed service for continuous monitoring of NVIDIA data center GPUs and CPUs"; "inventory and visualization, reporting with alerts and health checks, and integrity with attestation"; "Integrity verification uses the NVIDIA Remote Attestation Service (NRAS)".
- Congress.gov, "H.R.3447 - Chip Security Act", 119th Congress. https://www.congress.gov/bill/119th-congress/house-bill/3447 - requires "chip security mechanisms that implement location verification" before export, reexport or in-country transfer; reporting of diversion or tampering to BIS; Commerce may verify "the ownership and location of a covered product"; "Ordered to be Reported in the Nature of a Substitute by the Yeas and Nays: 42 - 0" on 26 March 2026.
