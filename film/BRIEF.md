# Two films for VentureForge

For Walker's Claude Code. Everything needed is on this branch: the skills (`.claude/skills/`), real footage of the app (`film/footage/`), the scripts, the logo, the music and the checks.

## 1. What to deliver

| | Film 1: the demo | Film 2: the walkthrough |
|---|---|---|
| Why | Required: "a demo video of up to 3 minutes showing the problem, the product and who it's for" | Orbomi only runs on Windows. The rules accept "a video that shows it working if judges can't open it directly" |
| Length | **2:00 to 2:45. Never over 3:00** | 3:00 to 4:00 |
| Tone | A story: a problem, an answer | A calm, honest tour, in order, nothing skipped |
| File | `film/out/orbomi-demo.mp4` | `film/out/orbomi-walkthrough.mp4` |

Both: English, 1920x1080, 30 fps, H.264, sound at -14 LUFS, readable with the sound off. For each one also: English captions as `.srt`, and a 1280x720 thumbnail `.png`. Plus `film/out/DEVPOST.md` (section 9).

**Deadline.** Submissions close Sunday 3 January 2027 at 5:00 PM Pacific (Monday 4 January, 2:00 AM in Paris). The team submits at 6:00 PM Paris time on 3 January, so both films are due **Saturday 2 January, in the evening**. Rules: https://ventureforge.devpost.com/

## 2. What the judges score

Working product 30%, problem and evidence 25%, business plan 20%, originality 15%, clear pitch 10%. So: show the app working for most of the film, make the problem obvious in the first 20 seconds, say who it is for in plain words.

Only the work done **since 27 December, 5:00 PM Pacific** is scored; an older project is allowed if we say what is new. New in that window, and all of it in the footage:

- the recap of a focus, each line with its reason;
- only a question gets through a focus; finished turns, failures and mail wait;
- workflows, proposed on the third similar request;
- a result is Checked, Fixed or Tossed, only once it was opened;
- "What fixed it?", shown again at the next failure;
- three commitments a week, at most.

Already there before: the mascot, the focus timer, the agents board, Allow once and Deny. Film 2 shows a small label "New this week" on the new ones.

## 3. Orbomi in short

A focus companion for the Windows desktop. An animated mascot (we say "she") watches your AI agents, and interrupts you only when one of them needs a decision. Everything else is kept and given back when your focus ends.

- **For**: people who work with several AI agents at once. Developers, freelancers, small teams.
- **Problem**: the agents do the work, and you become the one who keeps checking on them.
- **Status**: free beta, version 0.9.6, Windows 10 and 11. Site: getorbomi.web.app. Installer: https://github.com/Dastinio28/orbomi/releases/latest/download/Orbomi-Setup.exe
- **Team**: Dastan, Elyas, Walker.

### Say only what is true

- Do not mention a price, a number of users, customers, testimonials or time saved. We have none to show.
- Do not show or announce the company and manager views (`npm run demo`). They are switched off in the released app.
- Do not say she works on Mac, on Linux, or with every AI tool.
- The footage is the real app, with test data. The agent events are sent by our test rig, the way Claude Code sends them. Film 2 says "test data"; film 1 shows "Real app, test data" in small type on the first product shot.
- Time was moved forward once, at the end of the focus in `1-focus.mp4`. Film 2 says it.
- If you add a figure about the problem, open its original source first, quote it exactly, and put the source on screen. A candidate: Microsoft, "Breaking down the infinite workday", 2025: https://www.microsoft.com/en-us/worklab/work-trend-index/breaking-down-infinite-workday . The film works without any figure.

## 4. The footage

2880x1620, 30 fps, no sound. Each clip has a `.json` with the second at which each thing happens (`marks`), right to about 0.5 s: look at the frame before you place a cut.

| Clip | Length | What happens |
|---|---|---|
| `1-focus` | 36 s | A focus starts. Two turns finish, a deploy fails, three emails arrive: silence. One permission question gets through, Allow once. The focus ends, the recap opens |
| `2-board` | 21 s | Three agents start, one is done, one needs an answer: Deny |
| `3-workflow` | 28 s | The third similar request, the proposal, the form, the result opened, then Checked |
| `4-last-fix` | 24 s | A deploy fails, works again, "What fixed it?", fails again with last time's line |
| `5-week` | 26 s | Three commitments, the fourth is refused |

She stands around the middle right of the frame and is bigger than in real life, so that you can zoom in. On the Agents page, the cards under the board say "Not connected" because the footage uses a test rig: keep them out of the frame.

**Another shot?** On a Windows PC, add a scene to `tools/film/record.js` and run it (Node, ffmpeg, `npm install`, `npm i --no-save playwright`, and an empty screen for a minute):

```
node tools/film/record.js focus
```

`film/example/index.html` is a tested composition: 3 seconds of `1-focus`, zoomed on the bubble (copy the clip and a local `gsap.min.js` next to it). Start from that zoom: scale 2.2, x -1840, y -1180.

On a Mac, work with the clips above. They cover both scripts.

## 5. Film 1, shot by shot

Voice: `film/script-demo.txt`, one paragraph per take. The synthetic voice speaks for 1:46; pauses and held shots make the rest. Times are a guide; the voice decides.

| Time | Voice (paragraph) | Picture |
|---|---|---|
| 0:00-0:16 | 1. You start an AI agent... | No product yet. Plain lavender background. Simple cards named "Agent 1", "Agent 2", "Agent 3" pile up, a cursor runs from one to the next, faster and faster: "Done?" "Stuck?" "Waiting for me?" This is an illustration: it must not look like a real product, ours or anyone's |
| 0:16-0:22 | 2. The agents do the work... | Everything stops. One line of text, the noise drops |
| 0:22-0:30 | 3. This is Orbomi | `1-focus` from 1 s, close on her. Her name on screen. Small: "Real app, test data" |
| 0:30-0:36 | 4. I start a focus | `1-focus` from 4.3 s: the timer, "I'll guard the door" |
| 0:36-0:48 | 5. Right now... | `1-focus` from 9.5 s. She stays calm. Beside her, outside the app, three small lines of text appear with the voice and fade: "agent finished", "deploy failed", "3 emails". Then hold the silence for one second |
| 0:48-1:04 | 6. But this does | `1-focus` from 16 s, tight on the bubble, then the click on Allow once |
| 1:04-1:17 | 7. When the focus ends | `1-focus` from 24.7 s: the bubble, the click, slow move down the recap |
| 1:17-1:27 | 8. The whole picture | `2-board`, close on the four columns |
| 1:27-1:46 | 9. What comes back | `3-workflow`: the proposal, the name typed (sped up), then Open and Checked |
| 1:46-2:00 | 10. She remembers | `4-last-fix`: the question, the line typed, then the next failure |
| 2:00-2:10 | 11. Who it is for | Calm shot of her, with the three words: developers, freelancers, small teams |
| 2:10-2:18 | 12. Privacy | Same shot, one line of text |
| 2:18-2:32 | 13. The end | Her, then the logo, "Free beta for Windows", getorbomi.web.app, held for 3 s |

`5-week` is not in film 1. Leave it out: one idea too many.

## 6. Film 2, the tour

Voice: `film/script-walkthrough.txt`, one paragraph per chapter, clips in the order 1, 2, 3, 4, 5, almost uncut. A small chapter title at the top left: Install, A focus, The recap, The board, Workflows, Last fix, The week. No effects, no opening sequence: the first picture is the app. For the install chapter, show two plain text cards (the link, then "More info, Run anyway"), not an imitation of the Windows warning.

The script says everything she does, so a judge on a Mac can score the product without opening it.

## 7. Look and sound

- Background: lavender, from `#eef0fb` to `#aab5df`, the one of the footage. Ink `#262B4A`. Accent `#8E9AD8`. Green `#3F7666` and red `#C9574B` only for done and failed.
- Type: Jost for titles (the family of the logo), Inter for the rest. Both are open source: put the files in the project.
- Logo: `film/brand/`. `-light` is for dark backgrounds. Never redraw it, stretch it or recolour it.
- Music: `film/music/seeker.ogg`, "Seeker" by Kai Engel, CC BY 4.0. Credit it in the description of both videos: https://commons.wikimedia.org/wiki/File:Kai_Engel_-_01_-_Seeker.ogg
- The craft (zooms, voice, mix, traps) is in `.claude/skills/orbomi-film/SKILL.md`.

## 8. How to work

1. Check the tools: Node 22 or later, ffmpeg, Python 3 with `edge-tts`. Install what is missing.
2. Look at the footage before writing anything: extract a few frames of each clip and read the `marks`.
3. Create the HyperFrames projects in `film/work/demo` and `film/work/walkthrough`. That folder and `film/out` are not committed.
4. Build **film 1 to the end first**, then film 2.
5. Do not stop to ask questions. Make the sensible choice and say it at the end. One thing is worth offering when film 1 is ready: Walker can read the script himself. A human voice is better than a synthetic one, a phone in a quiet room is enough, one file per paragraph.
6. You may change a few words of the script to fit the picture. Do not add claims.

A film is finished when:

- `node film/tools/check.js film/out/orbomi-demo.mp4 --max 180` says ALL GOOD (without `--max` for film 2);
- you have looked at a picture from every shot, and nothing is cut off, hidden by the cursor, or on screen too briefly to read;
- the voice and the picture say the same thing at the same moment;
- the captions match the words that are spoken;
- every sentence passes "Say only what is true" (section 3).

## 9. After the films

- `film/out/DEVPOST.md`: a title and a short description for each video, the music credit, and the list of what was used, because the rules ask for it: HyperFrames, ffmpeg, Claude Code, the synthetic voice if it stayed, the music.
- **Publish nothing yourself**: no YouTube, no Devpost, no release. Walker watches both films first, then uploads them to YouTube (Public or Unlisted, not Private: judges must be able to open them) and sends the two links to Dastan. The links must stay open until the results on 7 January.
- Do not commit the finished videos and do not merge this branch into `main`.
- Walker must be listed as a teammate on Devpost before the deadline. Nobody can be added afterwards.
