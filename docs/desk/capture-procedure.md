# Capture procedure: the two measurements this desk owes

Written 19 December 2026 by the guides reporter. Two finished pieces are parked because they
need a measurement we have not run: the shader compilation guide needs a first-run compile
captured, and the settings guide needs a picture of an actual settings menu. This is what to
capture, how to capture it so the result is usable, and what to do with it when it arrives.

It exists because the alternative is worse. The shader guide could publish on vendor
documentation and read as sourced while making a causal claim nobody measured. The settings
guide could keep a store screenshot where a settings screen belongs. Both are one afternoon
on a Windows PC away from being right.

## Before either capture

Write these down at the time, not afterwards. A capture without them cannot be published:

- the game and its patch or build number
- the GPU and the driver version
- the resolution and the preset
- the date
- whether it is our own capture (it is, and the caption will say so)

Save the file at its full size and **do not crop**. If a publisher mark or a watermark is in
frame, it stays in frame. If the capture needs the HUD hidden for the frame-time graph, hide
it in the game's settings rather than in the image editor.

## Capture 1: a graphics settings menu

**For:** `docs/desk/drafts/which-graphics-settings-affect-performance.md`, which currently
carries Cyberpunk 2077 store art where a settings screen belongs.

**What to capture:** the video or graphics options screen of one of the games in the table -
Forza Horizon 6, Crimson Desert or Cyberpunk 2077 - at 1920x1080 or larger, with enough of the
list visible to show the settings the piece talks about (texture quality, shadows, volumetric
fog, ray tracing or global illumination).

**How:**

1. Launch the game at 1920x1080 or above, windowed or fullscreen, and open its graphics menu.
2. Scroll so the settings named in the table are on screen. One screenful is enough; two
   captures is better than a stitched image.
3. Capture with the game's own screenshot key or the GPU overlay's capture (NVIDIA's overlay
   captures with Alt+F1 by default). Do not use a phone photo of a monitor.
4. Save as PNG at full size.

**What replaces what:** the image in the draft, its alt text, and the caption. The caption
becomes: `The graphics options menu in <game>, captured <date> on <GPU> with driver <version>.
Image: our screenshot.` The alt text describes what is visible in the menu, not the headline.

**If it cannot be done:** the Steam art stays and the caption keeps saying that it is the
game and not a settings screen. That is honest, and it is the fallback, not a failure.

## Capture 2: a first-run shader compile

**For:** `docs/desk/drafts/shader-compilation-stutter.md`, which is parked until this exists.
Its claim is causal - let the compile finish, and here is what skipping it costs - and a
vendor page is not evidence for it.

**What to capture:** the frame-time graph twice, on the same scene.

- **Run A, cold:** the game's first launch with an empty driver shader cache, through the
  compile and into the first minutes of play.
- **Run B, warm:** the same scene again, after the compile has finished and the cache is warm.

**How:**

1. Pick a game that compiles shaders on first launch and whose scene you can repeat exactly.
   A game with a visible compiling step is the clearest case.
2. Empty the driver cache first, using the vendor's own procedure rather than deleting folders
   by hand: NVIDIA's support article on deleting shader cache files gives the setting and the
   folders, and says the files are recreated on the next launch.
3. Turn on the overlay's frame-time graph (Steam's performance monitor, or the NVIDIA app
   overlay). Use the graph, not the frame rate counter: the counter hides the spike.
4. Capture the graph during the compile and the first minutes of play. Note the timestamp.
5. Play the same scene a second time and capture the graph again.
6. If the game offers a shader pre-compile screen, note whether you let it finish.

**What it proves, and what it does not.** The difference between the two captures is the cost
of the compile on that machine, for that game, at that preset. It is not a general figure, and
the piece will say so: one game, one card, one driver, one date. If the two captures look the
same, that is a result too - it would mean the compile is not what that game's first-run hitch
was, and the piece changes rather than the evidence being massaged.

**If the game ships precompiled shaders through Microsoft's Advanced Shader Delivery,** the
compile will be short by design. Capture it anyway and say so: a short compile on a supported
title is the feature working, and it belongs in the piece as the counter-example.

## Where the results go

1. The images go into the two drafts, with alt text and a caption naming the game, the
   hardware, the driver and the date, and saying it is our capture.
2. The shader guide gets a short section, "What we measured", with the two graphs and one
   sentence each: what the cold run did, what the warm run did, on that machine.
3. The freshness line on each piece moves to the date of the capture, and the handover records
   which piece now has a measurement of its own.
4. If a capture fails - the game would not launch, the overlay would not draw, the cache
   procedure did not work - say exactly that in the handover. A failed capture that is
   recorded is worth more than a claimed one that cannot be repeated.
