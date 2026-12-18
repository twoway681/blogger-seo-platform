---
slot: none
parked: 18 December 2026 - drafted, not scheduled. The editor assigns a slot; this line stays `none` until then.
title: Which Graphics Settings Affect Performance Most? Start Here
focus_keyword: which graphics settings affect performance
labels: Gaming, Guide, Hardware
sources: 4 fetched 18 Dec 2026, passages pasted in which-graphics-settings-affect-performance.sources.json
claim_gate: passes locally; every figure is quoted from the pasted passage, nothing averaged by us
internal_link: https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html (frame time, the overlay that shows what a setting costs)
description: Which graphics settings affect performance most, with the card, resolution and date beside every figure, quoted from the outlets that ran the tests.
word_count: 1561 (checker count, whole draft including sources)
kill_if: a source is retracted, or a row's rig cannot be stated in the table
subject: which graphics settings affect performance most, and what each one costs
image_subject: Cyberpunk 2077 in a car at night, from the Steam store listing, one of the games whose settings are measured below, not a settings screen
---

**Which graphics settings affect performance most depends on the engine, but the order is stable enough to use on any card you own.** Ray tracing and global illumination take the largest share of your frames, shadows and geometry sit behind them, textures cost almost nothing until they exceed your card's memory, and the rest of the menu is worth about one percent each. Every figure below is somebody else's measurement, named with the card, the resolution and the date it ran.

![Two characters in a car at night, city lights through the windscreen, in Cyberpunk 2077.](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/ss_2f649b68d579bf87011487d29bc4ccbfdd97d34f.1920x1080.jpg?t=1794474878)

Cyberpunk 2077, one of the games measured below. This is the game, not a settings screen: the publisher's own store image stands in until we capture one. Image: CD Projekt, from the [Steam store listing](https://store.steampowered.com/app/1091500/Cyberpunk_2077/).

## Every number here is somebody else's run

None of these tests is ours. We have not run them, we do not have the cards, and a page that reprinted a percentage without saying whose it was would be worse than no page. So each row names the outlet, the card, the resolution and the date, and the figure is quoted from that article rather than averaged into a new number.

That has one consequence worth stating plainly: where two rows disagree, both are right for the machine they were measured on. A setting that costs 2% on one card can cost 30% on another, and the table says which is which instead of hiding the disagreement in a single figure.

## Which graphics settings affect performance most, in one table

| Setting | What it cost, and whose run it is |
| --- | --- |
| Ray tracing, maximum, 36 games | 32% average, over 30% in 21 of the 36. TechSpot, 30 October 2024, RTX 4090 and RX 7900 XTX at 4K |
| Ray tracing, lowest settings, same 36 games | 22% average, under 15% in 12 of the 36. TechSpot, 30 October 2024, same cards |
| Path tracing, Cyberpunk 2077 | 75% against ultra. TechSpot, 3 October 2023, RTX 4070 12GB and Ryzen 7 7800X3D |
| Ray-traced reflections against ultra screen space reflections, Cyberpunk 2077 | 24%. TechSpot, 3 October 2023, RTX 4070 |
| Screen space reflections, ultra to low, Cyberpunk 2077 | 26% gain. TechSpot, 3 October 2023, RTX 4070 |
| Lighting quality, Crimson Desert | the most performance-intensive setting after ray reconstruction. TechSpot, 22 March 2026, RTX 5060 Ti 16GB at 1440p |
| Environment texture quality, Forza Horizon 6 | 2% from extreme to high, 4% from maximum to minimum. TechSpot, 20 May 2026, RTX 5060 Ti 16GB at 1440p |
| Environment texture quality on an 8GB card, Forza Horizon 6 | nearly 30% from extreme to high. TechSpot, 20 May 2026, 8GB RTX 5060 |
| Shadow quality, Forza Horizon 6 | about 2% from extreme to ultra. TechSpot, 20 May 2026, RTX 5060 Ti 16GB at 1440p |
| Volumetric fog, Forza Horizon 6 | about 1% from maximum to minimum. TechSpot, 20 May 2026, RTX 5060 Ti 16GB at 1440p |
| Volumetric fog, Cyberpunk 2077 | 1% from ultra to high, 7% from ultra to medium. TechSpot, 3 October 2023, RTX 4070 |
| Post-process effects, Crimson Desert | about 1% from cinematic to low. TechSpot, 22 March 2026, RTX 5060 Ti 16GB at 1440p |
| The whole preset, Cyberpunk 2077 | 70% gain from preset scaling alone. TechSpot, 3 October 2023, RTX 4070 |

## Which graphics settings are GPU intensive?

Ray tracing is the answer, and the size of the bill is the surprise. Across the 36 games TechSpot tested on an RTX 4090 and an RX 7900 XTX at 4K, turning on the lowest ray tracing settings cost 22% of the frame rate on average, and the highest settings cost 32% ([TechSpot, 30 October 2024](https://www.techspot.com/article/2910-ray-tracing-performance-test/)). In 21 of those 36 titles the maximum setting cost more than 30%.

The worst case in the same set is path tracing. In Cyberpunk 2077 it drops performance by 75% against ultra settings, which is a quarter of the frames you had, and TechSpot calls that virtually unplayable on most mid-range hardware ([TechSpot, 3 October 2023](https://www.techspot.com/guides/2745-cyberpunk-20-phantom-optimization/)). Ray-traced reflections alone were gentler: 24% against ultra screen space reflections on the RTX 4070, with the gap wider on AMD cards.

Below ray tracing, the order depends on the engine. In Forza Horizon 6, shadow quality costs about 2% from extreme to ultra and environment texture quality costs 2% from extreme to high, so neither is where your frames went. In Crimson Desert the most expensive setting after ray reconstruction is lighting quality, which is the setting that carries global illumination in that game.

## Which graphics settings are CPU intensive?

These are the settings whose cost only appears when the processor is the limit, and the sources are careful about it. Crowd density is the clearest example: TechSpot's Cyberpunk guide says it changes the number of characters in busy areas and that, while the GPU is the limit, it has little to no impact on performance. On a slower processor in a busy city it is the setting you would reach for first, and on a fast one it does nothing.

Environment geometry is the other. It controls how much of the world is loaded, and Forza Horizon 6's own guide treats the gap between its top settings as substantial in what it draws, which is why it belongs in the CPU-side list rather than with the textures. Simulation quality is the counter-example: in Crimson Desert, TechSpot measured no performance difference at all when changing it.

One condition to carry with these rows: the CPU in every test above is a recent eight-core, a Ryzen 7 7800X3D or a 9800X3D. On an older processor the same settings cost more, and none of the four articles measures that.

## The settings that cost almost nothing

Textures are the clearest case. In Forza Horizon 6, environment texture quality moved performance by 2% from extreme to high and 4% from maximum to minimum, so the top setting is nearly free on a card with memory to spare ([TechSpot, 20 May 2026](https://www.techspot.com/article/3127-forza-horizon-6-optimization/)). Crimson Desert measured virtually no performance impact from texture quality at all, and dropping it to low saved around 0.5GB of video memory ([TechSpot, 22 March 2026](https://www.techspot.com/article/3105-crimson-desert-optimization/)). Cyberpunk's guide found the same, with the caveat that it holds when you have enough video memory.

Volumetric fog is nearly free at the top of its range and expensive further down: 1% from ultra to high in Cyberpunk, but 7% from ultra to medium, which is the rare case where the middle setting is the one that costs. Post-process effects came to about 1% in Crimson Desert, inside the margin of error by TechSpot's own account.

## Why the order moves

Three things move a setting up or down this list, and the table shows all three.

Video memory is the first. Environment texture quality is a 2% setting on a 16GB card and nearly a 30% setting on an 8GB one, in the same game, in the same article. If your card is at its limit, the texture slider is the most expensive thing on the menu, and if it is not, it is the cheapest.

The engine is the second. Shadows cost about 2% in Forza Horizon 6. In Crimson Desert, the most expensive setting after ray reconstruction is lighting quality. Two games, two different answers, and both rows are about the work a game does with light.

The vendor is the third. Ray tracing costs more on Radeon cards in TechSpot's tests, which is why the ray tracing rows name both cards rather than one.

## How to find your own answer in fifteen minutes

The method below is the one the four articles in Sources use, and we have not tested it here: treat it as their procedure rather than our result.

1. Pick one scene you can repeat exactly, and stand in the same place each time.
2. Note the frame rate with everything as it is, three runs, and take the middle one.
3. Change one setting, and only one, then run the same three passes.
4. Write the difference down before you change the next setting.
5. Stop when the difference is inside the noise, which in the guides above is about 1%.

Two things make this worth doing rather than trusting a list. The setting that costs the most on your card may not be the one at the top of this page. Those rows were measured on other cards. And the overlay that shows you the cost per frame is the same one that shows a stutter, which our guide to [why a game can stutter at a solid frame rate](https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html) covers in order.

**Checked 18 December 2026.** The figures above were read from the four TechSpot articles in Sources on that date. None of them is our own measurement, and the page says so in every row rather than in a footnote.

## Sources

- TechSpot, *Forza Horizon 6 Optimization Guide*, 20 May 2026: [techspot.com](https://www.techspot.com/article/3127-forza-horizon-6-optimization/)
- TechSpot, *Crimson Desert Optimization: Best Settings for Performance and Visual Quality*, 22 March 2026: [techspot.com](https://www.techspot.com/article/3105-crimson-desert-optimization/)
- TechSpot, *Cyberpunk 2.0: Phantom Liberty Optimization Guide*, 3 October 2023: [techspot.com](https://www.techspot.com/guides/2745-cyberpunk-20-phantom-optimization/)
- TechSpot, *Is Ray Tracing Worth the FPS Hit? 36 Game Performance Investigation*, 30 October 2024: [techspot.com](https://www.techspot.com/article/2910-ray-tracing-performance-test/)
