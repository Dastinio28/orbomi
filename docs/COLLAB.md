# Who is working on what

Update this file in your first and last commit of each task (see `AGENTS.md`). One line per task.

## In progress

| Branch | Who | Topic | Files touched |
|---|---|---|---|
| dastan/workflows-spotted | Dastan | Workflows, 1 of 7: a request that comes back a third time becomes a workflow in one click (Agents page, Workflows tab). The next branches build on this one, in order: result-verdicts, last-fix, company-accounts, week-commitments, morning-brief, person-facts | `work.js`, `agents.js`, `main.js`, `preload.js`, `renderer/hub.*`, `renderer/hub-work.js`, `renderer/app.js` |
| dastan/result-verdicts | Dastan | Workflows, 2 of 7: the result of a workflow is signed Checked, Fixed or Tossed once opened, instead of Viewed | same files, `renderer/states.js`, `renderer/index.html`, `renderer/style.css` |
| dastan/last-fix | Dastan | Workflows, 3 of 7: when a workflow that failed works again, one optional line "What fixed it?", shown the next time it fails | same files |
| dastan/company-accounts | Dastan | Workflows, 4 of 7: named accounts and three roles, off until the rules are deployed; a demo company of 12 people | `company.js`, `demo.js`, `firestore.rules`, `main.js`, `preload.js`, `team.js`, `renderer/hub*`, `renderer/hub-company.js` |
| dastan/week-commitments | Dastan | Workflows, 5 of 7: three commitments a week, filled by signed results, "I'm stuck" with a line and a date | `work.js`, `renderer/work-core.js`, `renderer/hub-week.js`, `demo.js`, `main.js`, `preload.js`, `renderer/hub*`, `renderer/app.js` |
| dastan/morning-brief | Dastan | Workflows, 6 of 7: the Today page of the leadership says the morning in three sentences, each one unfolds to its signed results | `renderer/work-core.js`, `renderer/hub-brief.js`, `renderer/hub*` |
| dastan/person-facts | Dastan | Workflows, 7 of 7: a person's month, four facts over 30 days that unfold to their lists, and the context the person writes. Same page for the person and those they answer to, nobody is compared or sorted | `renderer/work-core.js`, `renderer/hub-people.js`, `work.js`, `demo.js`, `main.js`, `preload.js`, `renderer/hub*`, `renderer/app.js` |

## Ideas / to do

- Pick an idea, move it to *In progress* with your branch name.

## Done

| Date | Who | Topic | PR |
|---|---|---|---|
| 2026-12-28 | Dastan | 0.9.4: a first launch cut short never asked again "individual or team?". The app now asks until there is an answer (`teamUnasked` in main.js, `askTeam` in hub.js); it opens by itself for it once. `tools/ask-test.js` plays it with real clicks | dastan/ask-team |
| 2026-12-28 | Dastan | 0.9.3: first launch, Team: the code field covered the Next button, nobody could join. The card now follows the height of its step; the button says "Join the team"; Enter works. `tools/team-test.js` plays it with real clicks | dastan/team-join |
| 2026-12-28 | Dastan | Web build: `brands.js` was asked for by the phone page but never copied (404 at every load). Copied and cached; the build now stops if a script of the page is missing | dastan/web-logos |
| 2026-12-22 | Dastan | 0.9.2: runs well on slow PCs (glass baked once by `tools/bake-glass.js`, three performance levels chosen from the hardware and the measured image cost, calmer background watchers, hub freed on low memory; setting Behavior > Advanced > Performance). New ORBOMI logo everywhere: the orb comes through the O, built by `tools/logo/make-logo.js` | dastan/light-and-logo |
| 2026-12-15 | Dastan | 0.9.1: the ORBOMI logo Dastan drew (atom symbol in place of the second O) everywhere: app icon, tray, wordmarks, extension, web, site. Built by `tools/logo/make-logo.js` from `tools/logo/` | dastan/new-logo |
| 2026-12-14 | Dastan | 0.9.0: Vulqen renamed Orbomi everywhere (code, logos, extension, hooks, web, repo `Dastinio28/orbomi`). Data, old install, extension folder, hooks, `vulqen run`, `vulqen://` links and IT policies carried over | dastan/rename-orbomi |
| 2026-12-13 | Dastan | 0.8.8: "App" button in the bar by default (opens the hub), hover pill followed over the whole glass, leans toward the pointer, fades with momentum on leave | dastan/arc-app-hover |
| 2026-12-13 | Dastan | Shared repo set up: AGENTS.md, CLAUDE.md, COLLAB.md, PR template, source synced to 0.8.7 | — |
