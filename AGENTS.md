# AGENTS.md — read this first

This file is the shared brief for every AI coding agent working on Orbomi: OpenAI Codex (Elyas), Claude Code (Dastan), or anything else. `CLAUDE.md` points here, so both tools read the same rules.

## Who works here

| Person | GitHub | Agent |
|---|---|---|
| Dastan (owner) | `Dastinio28` | Claude Code |
| Elyas | `founder12345` | ChatGPT Codex |

Both humans speak French. Answer them in French; write code, comments, commit messages, UI text and docs in **English**.

## What Orbomi is

A desktop focus companion for Windows and Mac built with Electron: an animated 3D mascot (three.js r128) that runs focus sessions, silences distractions, and shows tasks, mail, calendar and the status of AI coding agents (Claude Code hooks, Codex's own records, chat assistants through their desktop apps on Windows and a browser extension). A web/phone version lives in `web/public` and syncs through Firestore. Full product description: `README.md`.

## Map of the code

| Path | Role |
|---|---|
| `main.js` | Electron main process: windows (mascot, hub, splash, gate), tray, store, IPC, auto-update, self-test |
| `preload.js` | Safe bridge between main and renderer (`contextBridge`) |
| `agents.js` | Local HTTP server 127.0.0.1:47821-47830, token-protected: Claude Code hooks, Codex notify, extension `/ext/*` |
| `work.js`, `renderer/hub-work.js` | The person's AI workflows: spotted on the third similar request (fingerprints of the title's words, never the title), named once, kept in `workflows.json` on this PC |
| `integrations.js` | Todoist, GitHub, Linear, Notion, Jira (tokens encrypted with `safeStorage`) |
| `mail.js` | Gmail OAuth, IMAP, iCal calendars |
| `native.js`, `desktop.js` | Windows-native helpers (UI Automation, ChatGPT/Claude desktop apps, Outlook) |
| `mac.js`, `tools/mac/` | Everything that differs on a Mac: front window, Keychain, sign-in item, commands, updates. Asks for no macOS permission. Build, installer and end-to-end test, run by `.github/workflows/mac.yml`; `mac-public.yml` plays the public line after a release |
| `quiet.js` | Silences Windows notifications during a focus, restores them after |
| `media.js` | Playlist play/pause through Windows SMTC (PowerShell) |
| `renderer/work-core.js` | The rules of workflows and commitments (days, weeks, boxes), pure functions shared by `work.js`, the app and the demo: count here, nowhere else |
| `renderer/hub-brief.js` | The point of the morning on Today: three sentences from fixed templates (`work-core.js`), and for each person the ones written about them |
| `renderer/hub-people.js` | A person's month: four facts counted by `work-core.js`, each with its list, and their own context. No score, no sort, no export, no comparison between people: keep it that way |
| `renderer/hub-week.js` | The week's commitments: three at most, "I'm stuck", the evening wrap-up. Kept by `work.js` |
| `company.js`, `renderer/hub-company.js` | A company: named accounts, three roles (employee, manager, leadership), one-time invitations, who reads whose shared work (`orgs/` in `firestore.rules`). Hidden until `LIVE` is true: the rules must be deployed and anonymous sign-in turned on first |
| `demo.js` | `npm run demo` / `npm run demo:employee`: a made-up company of 12 people and 8 workflows, played through `work.js`. Its own folder and port, nothing sent |
| `team.js` | Team code, weekly totals in Firestore |
| `review.js` | End-of-day review |
| `renderer/orbomi.js` | The 3D mascot (model, rings, orbiting planets) |
| `renderer/app.js` | Mascot window logic (radial menu, bubbles, focus timer) |
| `renderer/arc.js` | Radial menu geometry |
| `renderer/recap.js` | The recap of a focus: what was kept, what came through, why. Pure rules, in memory only |
| `perf.js`, `renderer/perf.js` | Performance levels: 0 full, 1 light, 2 lighter (hardware rule + measured image cost, setting `perf`) |
| `renderer/glass.js` | The mascot's glass, pre-rendered (made by `tools/bake-glass.js`, never by hand) |
| `renderer/hub.*` | The hub window (tasks, agents board, inbox, settings) |
| `renderer/brands.js`, `renderer/brand/` | Official brand logos (always real logos, never generic icons) |
| `extension/` | Chrome/Edge MV3 extension (ChatGPT, Outlook web, site blocking) |
| `hook/*.cs` | Small C# helpers compiled to `orbomi-hook.exe` / `orbomi-watch.exe` (`node tools/build-hook.js`) |
| `web/public/` | Web app (orbomi.web.app). Some files are copies of `renderer/` made by `tools/build-web.js` |
| `tools/` | Build, release, test and asset scripts |
| `firestore.rules` | Firestore security rules (project `veyra-companion`) |

## Run and test

```bash
npm install
npm start                 # run the app
npm run selftest          # self-test with demo data (ORBOMI_SELFTEST=1)
node tools/clip-check.js  # 3D accessories stay outside the shell
node tools/ext-test.js    # browser extension tests
node tools/integrations-test.js
node tools/work-test.js    # workflows, without the app
node tools/work-ui-test.js # workflows in the real app, real clicks (Playwright, see tools/app-rig.js)
node tools/verdict-ui-test.js # checked, fixed, tossed: her bubble, the board, the keyboard, a restart
node tools/lastfix-ui-test.js # what fixed it: fails, works again, fails again
node tools/recap-test.js   # what agents really say, questions side by side, the rules of the recap
node tools/recap-ui-test.js # a focus and its recap in the real app, real clicks
node tools/core-test.js    # the sentences of the morning and the four facts, as pure rules
node tools/week-test.js    # the week's commitments, without the app
node tools/week-ui-test.js # the same with real clicks
node tools/company-test.js # accounts and rules, on the Firebase emulators (firebase CLI and Java)
node tools/company-ui-test.js # two people, two PCs, same emulators
node tools/demo-ui-test.js # the demo company, as its head and as an employee
```

These run on Windows; `.github/workflows/mac.yml` runs most of them on a Mac too, and `tools/mac/smoke.js` plays an install, a first launch and an update on macOS 15 and 26, on both chips. To test without touching your real data, set `ORBOMI_USERDATA` to a temporary folder.
`oauth.json` (Google OAuth client) is **not** in the repo: copy `oauth.example.json` and fill your own, or skip mail features.

## How we work together (mandatory)

1. **Never commit straight to `main`.** One branch per task: `elyas/<short-topic>` or `dastan/<short-topic>`.
2. **Before starting**, pull `main` and read `docs/COLLAB.md` (who is working on what). Add a line for your task there in your first commit, so the other side does not touch the same files.
3. **Small pull requests**, one topic each, into `main`. Fill in the PR template. `main` is protected: Elyas's PRs are merged after Dastan's review.
4. **Run the tests above** before opening a PR and paste the result in the PR.
5. **When you finish**, update `docs/COLLAB.md`: move your line to *Done* with a one-line summary.
6. If two branches touch the same file, the second one rebases on `main` before merging.

## Hard rules

- **Never publish a release** (`tools/publish-release.js`, `npm run build:win` uploads, GitHub Releases). Every release auto-updates real users' PCs: only Dastan publishes.
- **Never deploy** Firebase (`firebase deploy`, `npm run deploy:web`) or change `firestore.rules` without Dastan.
- **No secrets in the repo**: no tokens, API keys, `oauth.json`, `signing.json`, `.pfx`, personal e-mails. The repo is public.
- Bump `version` in `package.json` only in a release PR prepared by Dastan.
- UI text in English only. Real services always show their official logo (`renderer/brand/`).
- Keep `web/public` in sync with `renderer/` through `tools/build-web.js`, never by hand.
- Never kill the app with `taskkill /IM Orbomi.exe` in scripts; close it from its tray or by PID.
