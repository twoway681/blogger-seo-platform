---
slot: none
slot_note: parked on 18 December. The live stutter guide already carries a shader H2 and a shader step,
  so this draft and that page compete for one query (standards section 6, the hub condition). No slot
  until the guides handover names what to cut and which lane-registry row moves; a queue that reads a
  date here would put a competing page live at 09:00 and the older page would lose.
title: What is shader compilation stutter, and why it hits PC
focus_keyword: shader compilation stutter
labels: Gaming, Guide, Hardware
sources: 6 fetched 17 Dec 2026, passages pasted in shader-compilation-stutter.sources.json
claim_gate: passes locally; every figure is quoted from the pasted passage, no derived numbers
internal_link: https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html (frame time, 1% lows, the order of checks)
image: Microsoft, Call of Duty launcher showing the Precompiled shaders installed panel, from the DirectX Developer Blog post on Advanced Shader Delivery
description: Shader compilation stutter is why a PC game hitches the first time an effect appears. What a shader is, why consoles skip it, and what players can do.
word_count: 1644 (checker count, whole draft including sources)
kill_if: Valve ships a new pre-caching UI, or Microsoft changes the ASD hardware requirements, before the 18 December 09:00 slot
subject: what shader compilation stutter is and why PC games get it
image_subject: the Call of Duty launcher showing the Precompiled shaders installed message, from Microsoft's shader delivery post
---

**Shader compilation stutter is a hitch where a game meets a shader it has not built for your card yet, and that frame waits for the driver.** The frame rate counter is not wrong: the average holds up and one frame took far longer than the rest. It shows up the first time an effect appears, it is a PC problem rather than a console one, and much of what a player can do about it comes from vendor documentation.

![The Call of Duty launcher: three soldiers in dark gear under the Call of Duty logo, with a panel in the bottom left corner reading Precompiled shaders installed.](https://devblogs.microsoft.com/directx/wp-content/uploads/sites/42/2026/10/cod1.webp)

Image: Microsoft, from the [DirectX Developer Blog post on Advanced Shader Delivery](https://devblogs.microsoft.com/directx/advanced-shader-delivery-is-available-now-across-hardware/); the game is Call of Duty: Modern Warfare 4, published by Activision, and the panel in the bottom left corner reads Precompiled shaders installed.

## What a shader is, and why it has to be compiled

Shaders are the programs a GPU runs to draw a frame. Epic's engine engineers describe them as the steps that do transformation, deformation, shadowing, lighting and post-processing, written in a language such as HLSL ([Epic Games, 4 February 2025](https://www.unrealengine.com/en-US/tech-blog/game-engines-and-shader-stuttering-unreal-engines-solution-to-the-problem)). That source text is not what the card executes. The game ships bytecode instead, DXIL for Direct3D 12 and SPIR-V for Vulkan, and the driver on your machine turns it into instructions for the card you actually own.

A studio cannot do that last step for every card in advance. Epic's post puts it plainly: a GPU binary compiled for AMD will not run on NVIDIA, and instruction sets can even change between hardware generations from the same vendor. One shader library is shipped because that is what runs on every card, and the per-card translation happens on the player's machine.

## Why the compile lands on the frame you are playing

Direct3D 12 and Vulkan moved the assembly of a pipeline state object into the game ([How-To Geek, 20 November 2026](https://www.howtogeek.com/this-is-how-shader-compilation-stutter-became-your-problem/)). A pipeline state object is the shaders plus the fixed settings a draw needs, packaged as one unit, and Epic says creating one can take tens of milliseconds or more for a single draw command. That is a very long frame, and it arrives the first time a shader is used.

The reason it cannot all be done in advance is the number of combinations. One material multiplies into many shader and state permutations, and Epic puts the total space at millions of possible pipelines, which it calls unfeasible to compile upfront for both time and memory. Fortnite Battle Royale compiles about 30,000 of them for a match and uses about 10,000 ([Epic Games](https://www.unrealengine.com/en-US/tech-blog/game-engines-and-shader-stuttering-unreal-engines-solution-to-the-problem)). Whatever is left over gets built when the game first meets it, and that is the frame you feel.

## Why the same game is smooth on a console

A console has one GPU to target, so its shaders can be compiled at the studio and shipped with the game. Epic's post is direct about the consequence: individual shaders are compiled to executable code and shipped, there is no combinatorial explosion from reusing one vertex shader with several pixel shaders, and there are no pipeline hitches on those platforms.

A PC has to build the same programs for whichever card is installed, so the work exists on one side of the fence and not the other. That is the mechanism behind the familiar complaint that a game runs cleanly on a console and hitches on a desktop, and it is why a patch that fixes one platform can leave the other untouched.

## What the compiling shaders screen does

That first-launch wait is the same work, done at the least inconvenient moment. Epic describes objects created during a level load precaching their pipelines while the loading screen is up. Skipping the screen does not delete the work. It moves the work to the first moment the effect appears, which is a moment you are playing rather than waiting.

A warm cache is not free either. Epic notes that fetching a pipeline from the driver cache at the moment it is needed can still take some time, and that even though it is much faster than compiling, it can lead to micro-stutters the first time a material is rendered. That is the small hitch on the second run of a level, not the long one on the first, and it is the short answer to why a game stutters the first time you play it and not the second.

## What changed in 2026: shaders delivered with the download

Microsoft's Advanced Shader Delivery takes the compile off the player's machine. The studio builds a state object database, the storefront delivers the compiled result with the download, and Microsoft lists shorter loads, less shader stutter in game and lower power use as the benefits ([Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/direct3d12/advanced-shader-delivery), updated 10 September 2026).

Microsoft's own example is Call of Duty: Modern Warfare 4, where it says shader compilation at first launch takes just a few seconds against several minutes on a typical PC without the feature ([DirectX Developer Blog, 21 October 2026](https://devblogs.microsoft.com/directx/advanced-shader-delivery-is-available-now-across-hardware/)). The limits are coverage and hardware: Windows 11 24H2 or higher, a supported GPU with a current driver, and a storefront that ships the package. Microsoft says the feature is live across AMD, Intel, NVIDIA and Qualcomm hardware, that it is expanding beyond the Microsoft Store and the Xbox PC app to Steam and Epic, and that Epic will roll it out for Fortnite. Unreal Engine 5.8.4 can build the database into a project today, per the same post.

## What you can do about it

None of the steps below was tested on our own hardware. Each one comes from the vendor documentation in Sources: Epic's engineering post, Valve's client note, NVIDIA's support article and Microsoft's pages on shader delivery.

1. **Let the first-launch compile finish.** If a game offers a shader pre-compile step, the work is going to happen either way, and the loading screen is the cheaper place for it. Epic's account of precaching during level loads is the reason to sit through it once.
2. **Expect one slow run after a driver update.** Epic's post says the driver cache is cleared when a new driver is installed, and that Fortnite takes around 20-30 seconds longer to load into a match when the cache is empty. A game that loads slowly on the first launch after an update is behaving as documented.
3. **Check that Steam's shader pre-caching is on.** Valve added Shader Pre-Caching in December 2017: Steam can download pre-compiled shaders for your specific video card, which Valve says reduces load times and in-game stuttering during the first few launches of OpenGL and Vulkan games. Valve's note says the feature can be disabled through an entry in the client's Settings dialog, so it is worth confirming it is enabled.
4. **Give the driver cache room.** In the NVIDIA app, Shader Cache Size sits under Graphics, then Global Settings. NVIDIA's support article gives the driver default as 16GB and says larger sizes can provide optimal performance with larger game libraries.
5. **Do not clear the cache to chase a stutter.** NVIDIA's article is about a damaged cache, which it says can cause crashes on launch, lower performance or visual artifacts, and the files are recreated the next time a game launches. A hitch that happens once per effect is not that fault, and deleting the cache costs you the fast first run.
6. **Install a shader delivery title the way Microsoft documents it.** The DirectX post asks players to install the Xbox PC app before downloading the game, and to keep the graphics driver up to date.

## Shader compilation stutter or something else? How to tell

If the hitch is in the same place every time you go there, it is usually work arriving with the world rather than a shader. If it happens once and is gone on the second run, it was compilation, because the result is now in the driver cache. If the whole game got worse on the day you updated the driver, the cache was rebuilt and will refill. If the average itself is low, that is a frame rate problem rather than stutter.

Our guide to [why a game can stutter at a solid frame rate](https://setveguides.blogspot.com/2026/12/why-does-my-game-stutter-when-fps.html) covers the overlay that separates those cases, including the frame-time graph and the minimums Valve's overlay reports.

## What to watch in patch notes

Three kinds of line are worth reading. A patch that adds a shader pre-compile step or a shader delivery package is a patch about compilation itself. A patch that adds effects or a new area is adding shaders, so a game that had settled down can hitch once more. And a patch that moves work off the render thread is doing the other half of the job: [the community mod that lifts Oblivion Remastered's frame rate](https://setveguides.blogspot.com/2026/12/the-oblivion-remastered-performance-fix.html) is an example of that kind of change, and it is why its frame-time graph flattens out.

One gap remains inside the engines. Epic says its precaching covers global compute shaders but, as of UE 5.5, not global graphics shaders, which can still cause rare one-time hitches the first time they are used. A stutter that survives everything else in a modern Unreal game can be one of those.

**Checked 17 December 2026.** The steps and figures above were read from the vendor pages in Sources on that date. Nothing here is a measurement of our own.

## Sources

- Epic Games, *Game engines and shader stuttering: Unreal Engine's solution to the problem*, 4 February 2025: [unrealengine.com tech blog](https://www.unrealengine.com/en-US/tech-blog/game-engines-and-shader-stuttering-unreal-engines-solution-to-the-problem)
- Microsoft Learn, *Advanced Shader Delivery overview*, updated 10 September 2026: [learn.microsoft.com](https://learn.microsoft.com/en-us/windows/win32/direct3d12/advanced-shader-delivery)
- Microsoft DirectX Developer Blog, *Advanced Shader Delivery is Available Now Across Hardware and Coming Soon to Other Storefronts*, 21 October 2026: [devblogs.microsoft.com](https://devblogs.microsoft.com/directx/advanced-shader-delivery-is-available-now-across-hardware/)
- NVIDIA, *Deleting NVIDIA Shader Cache files*, updated 25 May 2026: [nvidia.custhelp.com](https://nvidia.custhelp.com/app/answers/detail/a_id/5735/~/deleting-nvidia-shader-cache-files)
- Valve, *Steam Client Update Released*, 13 December 2017: [store.steampowered.com](https://store.steampowered.com/oldnews/35534)
- How-To Geek, *This is how shader compilation stutter became your problem*, 20 November 2026: [howtogeek.com](https://www.howtogeek.com/this-is-how-shader-compilation-stutter-became-your-problem/)
