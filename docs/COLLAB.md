# Who is working on what

Update this file in your first and last commit of each task (see `AGENTS.md`). One line per task.

## In progress

| Branch | Who | Topic | Files touched |
|---|---|---|---|

## Ideas / to do

- Pick an idea, move it to *In progress* with your branch name.

## Done

| Date | Who | Topic | PR |
|---|---|---|---|
| 2027-01-01 | Dastan | 0.9.9: at night, what an agent wants to run, a long wait and "Connected" were too dark to read on the Agents and Settings pages. `tools/contrast-test.js` measures them by day and by night | dastan/dark-contrast |
| 2027-01-01 | Dastan | README brought to 0.9.8: Windows and Mac, workflows, the five states, the recap, what is switched off, how to run the tests. New screenshots taken from the running app. `bar-open.png` removed, the bar is in `focus-running.png` | dastan/readme-0.9.8 |
| 2026-12-30 | Dastan | 0.9.8: once a result is signed, wherever it was, she stops asking about it: bubble, queue and quick keys (`signed` in renderer/app.js). Before, a key pressed after could change the answer. Played in `tools/verdict-ui-test.js` | dastan/verdict-once |
| 2026-12-30 | Dastan | 0.9.7: Orbomi for Mac (macOS 12 or later, Apple chip and Intel). `mac.js` does what the Windows helpers do, without asking for any permission; one line in Terminal installs it with no warning (`tools/mac/install.sh`), and it updates itself. Built and tested on GitHub's Macs (`.github/workflows/mac.yml`), fetched by `tools/mac/fetch.js`, then published with the Windows files by `tools/publish-release.js` | dastan/mac |
| 2026-12-29 | Dastan | 0.9.6: a focus keeps what is not a decision and gives it back as a recap, each line with its reason (`renderer/recap.js`, in memory only, one hour). Agent signals are no longer guessed: new state Unknown. Several permission questions of one session each keep their place | dastan/focus-recap |
| 2026-12-29 | Dastan | 0.9.5: release of the seven workflow branches (#9 to #15). The views of the leadership stay off (`LIVE` false in `company.js`) | dastan/release-0.9.5 |
| 2026-12-29 | Dastan | Workflows, 7 of 7: a person's month, four facts over 30 days that unfold to their lists, and the context the person writes. Same page for the person and those they answer to; nobody is scored, sorted or compared | dastan/person-facts |
| 2026-12-29 | Dastan | Workflows, 6 of 7: the Today page of the leadership says the morning in three sentences from fixed templates, each one unfolds to its signed results | dastan/morning-brief |
| 2026-12-29 | Dastan | Workflows, 5 of 7: three commitments a week, filled by signed results, "I'm stuck" with a line and a date | dastan/week-commitments |
| 2026-12-29 | Dastan | Workflows, 4 of 7: named accounts and three roles (`company.js`), and a demo company of 12 people (`npm run demo`, `npm run demo:employee`). Off for real use: `firestore.rules` is written but NOT deployed, anonymous sign-in is not enabled, `LIVE` is false in `company.js` | dastan/company-accounts |
| 2026-12-29 | Dastan | Workflows, 3 of 7: when a workflow that failed works again, one optional line "What fixed it?", shown the next time it fails | dastan/last-fix |
| 2026-12-29 | Dastan | Workflows, 2 of 7: the result of a workflow is signed Checked, Fixed or Tossed once opened, instead of Viewed | dastan/result-verdicts |
| 2026-12-29 | Dastan | Workflows, 1 of 7: a request that comes back a third time becomes a workflow in one click (Agents page, Workflows tab). `work.js`, `renderer/hub-work.js` | dastan/workflows-spotted |
| 2026-12-28 | Dastan | 0.9.4: a first launch cut short never asked again "individual or team?". The app now asks until there is an answer (`teamUnasked` in main.js, `askTeam` in hub.js); it opens by itself for it once. `tools/ask-test.js` plays it with real clicks | dastan/ask-team |
| 2026-12-28 | Dastan | 0.9.3: first launch, Team: the code field covered the Next button, nobody could join. The card now follows the height of its step; the button says "Join the team"; Enter works. `tools/team-test.js` plays it with real clicks | dastan/team-join |
| 2026-12-28 | Dastan | Web build: `brands.js` was asked for by the phone page but never copied (404 at every load). Copied and cached; the build now stops if a script of the page is missing | dastan/web-logos |
| 2026-12-22 | Dastan | 0.9.2: runs well on slow PCs (glass baked once by `tools/bake-glass.js`, three performance levels chosen from the hardware and the measured image cost, calmer background watchers, hub freed on low memory; setting Behavior > Advanced > Performance). New ORBOMI logo everywhere: the orb comes through the O, built by `tools/logo/make-logo.js` | dastan/light-and-logo |
| 2026-12-15 | Dastan | 0.9.1: the ORBOMI logo Dastan drew (atom symbol in place of the second O) everywhere: app icon, tray, wordmarks, extension, web, site. Built by `tools/logo/make-logo.js` from `tools/logo/` | dastan/new-logo |
| 2026-12-14 | Dastan | 0.9.0: Vulqen renamed Orbomi everywhere (code, logos, extension, hooks, web, repo `Dastinio28/orbomi`). Data, old install, extension folder, hooks, `vulqen run`, `vulqen://` links and IT policies carried over | dastan/rename-orbomi |
| 2026-12-13 | Dastan | 0.8.8: "App" button in the bar by default (opens the hub), hover pill followed over the whole glass, leans toward the pointer, fades with momentum on leave | dastan/arc-app-hover |
| 2026-12-13 | Dastan | Shared repo set up: AGENTS.md, CLAUDE.md, COLLAB.md, PR template, source synced to 0.8.7 | — |
