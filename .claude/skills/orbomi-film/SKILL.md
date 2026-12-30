---
name: orbomi-film
description: How to make the two Orbomi films for the VentureForge hackathon (the 3-minute demo and the walkthrough for judges who cannot open the app). Use for any video, voice-over, edit, sound mix, caption or render of Orbomi in this repository.
---

# Orbomi films

Read `film/BRIEF.md` first: deliverables, facts, scripts, footage, checks. This skill is the craft.

## Which skill for what

| Need | Skill |
|---|---|
| How a composition is written (read before any HTML) | `hyperframes-core` |
| Commands: init, lint, snapshot, render | `hyperframes-cli` |
| Zooms, card entrances, text reveals | `hyperframes-animation`, `hyperframes-keyframes` |
| Typography, palette, pacing | `hyperframes-creative` |
| Voice, sound effects, loudness | `media-use`, `hyperframes-audio` |
| Ready-made blocks | `hyperframes-registry` |

`film/BRIEF.md` replaces the intent interview of `hyperframes` and the storyboard gates of `product-launch-video`: do not ask those questions again. If a skill disagrees with the brief, the brief wins.

## Picture

1. **The real app is the star.** Every product shot comes from `film/footage/` or from `tools/film/record.js`. Never redraw the interface, never generate it with an image or video model, never fake a feature.
2. **Get close.** The footage is 2880x1620 and the film is 1920x1080: a zoom of 1.5 is lossless and 2.2 still looks clean. A bubble must be readable on a phone, so the full screen is only for the first second of a scene.
3. **One idea per shot.** Ease in to where the action will be about 0.5 s before it happens, hold still while the viewer reads, ease out. Never zoom while text is being read.
4. **Reading time.** Any text stays at least 0.35 s per word, and never under 1.5 s.
5. **Cuts.** Straight cuts between two moments of the same clip, a 0.4 s dissolve between chapters. No spinning, no glitch, no flash, no gradient wipes.
6. **Cut the dead air** out of the clips with the `marks` of the JSON next to each one. Speed up typing (x1.5 to x2), never an animation of the mascot.
7. **Titles**: a few words, sentence case, ink `#262B4A` on the light lavender of the app, one accent (`#8E9AD8`). At most one title on screen at a time. No stock icons, no emoji, no invented logos, no fake player controls.
8. **Orbomi is named within the first 10 seconds**, by the voice and on the screen. The logo appears once, at the end, never parked in a corner.

## Voice

- Natural, calm, like explaining to a friend. Short sentences, real pauses after a strong line. No hype words.
- **Best: a human voice.** Build with a synthetic voice first so the edit never waits, then replace it with the recording and re-time the cuts to it.
- Synthetic: `python film/tools/voice.py script.txt out/voice` (free, no key, gives the time of every word). One take per paragraph, same voice in both films.
- Clean a recording: high-pass at 80 Hz, light noise reduction, gentle compression, no reverb.
- A word or a card appears exactly when the voice says it: place it from the word timings, not by eye.

## Sound

- The sound follows the picture. During the noise of the opening, the mix is crowded; when the focus starts, it opens into calm and almost empties. That contrast is the product.
- Effects: few, soft, in the key of the music (felt piano note, small breath of air, light tick on a click). No pops, booms, whooshes, keyboard clatter, and not a bell on every movement.
- Music about 18 dB under the voice, up in the gaps, fading out over the last 2 s.
- Final mix: -14 LUFS integrated, true peak at most -1.5 dBTP.

## HyperFrames traps

- One paused timeline, registered on `window.__timelines["main"]`. A `<video>` is `muted playsinline`, has `data-start`, `data-duration`, `data-track-index`, and `data-media-start` to start later in the clip. It must not sit inside another timed element.
- To zoom, animate `scale`, `x`, `y` of a wrapper around the video, never `left`, `top`, `width` or `height`.
- Several `fromTo` on the same property: `immediateRender: false` from the second one on.
- Fonts, music and clips are local files in the project. Nothing is loaded from the network at render time.
- Never touch the project while it renders.

## Work order

1. Voice (temporary), word timings.
2. Rough cut at low quality, no titles. Watch it once from start to end.
3. Titles, zooms, captions.
4. Sound.
5. `npx hyperframes lint`, then `snapshot` at every cut and in the middle of every shot, **and look at the pictures**: text cut off, cursor hiding a word, empty frame, wrong moment.
6. Final render, then `node film/tools/check.js <film.mp4> --max 180`.
7. Watch the final file at normal speed and with the sound off: the story must still be clear.

Final encoding: H.264 High, yuv420p, bt709, 30 fps, CRF 16 to 18, AAC 48 kHz 320k, `+faststart`.
