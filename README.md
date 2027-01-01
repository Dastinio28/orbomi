# Orbomi

A focus companion for your desktop, on Windows and Mac. Orbomi is an animated 3D mascot that runs focus sessions, silences distractions, and gathers in one place the things that usually pull you out of deep work: your tasks, your inboxes, your calendar, and the status of your AI coding agents and chat assistants.

<p align="center"><img src="docs/screenshots/mascot-states.png" alt="Orbomi mascot: idle, focusing, task done, timer" width="760"></p>

![Agents board: Claude Code, Codex and a command, sorted by Needs you, Working, Unknown, Done and Failed](docs/screenshots/hub-agents.png)

| An agent needs an answer | During a focus | When the focus ends |
|---|---|---|
| <img src="docs/screenshots/question.png" alt="Orbomi asks: Claude Code wants to run a command, Allow once or Deny" width="250"> | <img src="docs/screenshots/focus-running.png" alt="Focus timer, with three things kept for the end" width="250"> | <img src="docs/screenshots/recap.png" alt="Recap: what was kept during the focus, each line with its reason" width="250"> |

| Today | Workflows |
|---|---|
| <img src="docs/screenshots/hub-home.png" alt="Today page: next task, focus of the week, tasks" width="420"> | <img src="docs/screenshots/hub-workflows.png" alt="A workflow and its last runs, marked Checked or Fixed" width="420"> |

_Version 0.9.8, captured from the running app with test data._

## Get Orbomi

- **Windows 10 and 11**: [download Orbomi-Setup.exe](https://github.com/Dastinio28/orbomi/releases/latest/download/Orbomi-Setup.exe)
- **macOS 12 or later** (Apple chip or Intel): paste this in Terminal, then Enter. No password, no warning, and Orbomi keeps itself up to date.
  ```sh
  curl -fsSL https://getorbomi.web.app/install.sh | sh
  ```
- **Phone or any browser**: [orbomi.web.app](https://orbomi.web.app)

Windows may show a SmartScreen warning because the build is not code-signed yet. Choose **More info**, then **Run anyway**. A Mac asks the same kind of question for the `.dmg` downloaded with a browser (System Settings, Privacy & Security, **Open Anyway**), not for the line above.

## The problem

Working with AI agents creates a new kind of context switching: you start a long Claude Code or Codex task, switch to something else, and keep checking back to see whether it finished or is waiting for a permission. Add mail, calendar and chat apps, and focus breaks every few minutes. Orbomi watches those sources for you and only interrupts when something needs you.

## Key features

**AI agent and assistant awareness**
- **Claude Code integration**: Orbomi installs hooks (UserPromptSubmit, PostToolUse, PermissionRequest, Notification, Stop, SessionEnd) that report to a local, token-protected HTTP server (`agents.js`, 127.0.0.1 only).
- **Answer permission prompts from the desktop**: a PermissionRequest is long-polled; the user can allow or deny from Orbomi, with a 45-second fallback to the terminal. Several questions from one session each keep their place.
- **Five states**: Needs you, Working, Done, Failed and Unknown. Unknown is for an agent that stopped without a result or has said nothing for 15 minutes: its state is not guessed.
- **Codex** sessions are read from `~/.codex` without installing anything.
- **Desktop chat apps** (Windows): a C# UI Automation watcher (`hook/orbomi-watch.cs`) detects, for ChatGPT, Claude, Grok and DeepSeek desktop apps, only the conversation title and whether an answer is being generated. It never reads message content.
- **Browser chat sites** are covered by the companion extension (`extension/`).
- Privacy by design: for a conversation, only its title, states and timestamps are kept, and they are dropped an hour after it was last used.

**AI workflows**
- A request that comes back a third time within 30 days can become a **workflow** in one click. Titles are compared through short salted fingerprints of their words, never stored as text (`work.js`).
- Once you have opened a result, you mark it **Checked, Fixed or Tossed**.
- When a workflow that failed works again, you can note what fixed it. Orbomi shows that line the next time it fails.
- Up to three **commitments** a week, filled by the results you mark, with an "I'm stuck" line.

**Focus**
- During a focus, only a question from an agent, an imminent calendar event or something you just opened gets through. Finished turns, failures and mail are kept and given back as a **recap** when it ends, each line with its reason (`renderer/recap.js`, in memory only, for an hour).
- Focus timer, today's list, weekly review heatmap (`review.js`).
- Distraction detection from the foreground window title via Win32 FFI (`native.js`, koffi); titles never leave the PC. On a Mac, window titles are not read: the browser extension spots the sites.
- On Windows, per-app toast notifications muted during a focus and restored afterwards (`quiet.js`).
- MV3 browser extension that blocks distracting sites during a focus.
- Media controls for Spotify, Deezer, YouTube Music and others (`media.js`); Spotify and Apple Music on a Mac.

**Mail, calendar and tasks (read-only)**
- Gmail and Google Calendar, Microsoft Graph mail and calendar: desktop OAuth with PKCE and a loopback redirect (`mail.js`).
- IMAP with app passwords (imapflow), iCal links, and the Outlook app via UI Automation (Windows).
- Task import and completion for Todoist, GitHub Issues, Linear, Notion and Jira (`integrations.js`).
- Credentials are encrypted at rest with Electron `safeStorage` on Windows, and with a key kept in the login Keychain on a Mac.

**Sync and teams**
- Phone sync through a single Firestore document whose ID is shared by QR code (`renderer/sync-core.js`), with a PWA companion at orbomi.web.app.
- Anonymous team counters, with admin writes protected by a hash chain enforced in `firestore.rules`.

## Architecture

```
Electron main process (main.js, IPC bridge in preload.js)
 ├── agents.js        local HTTP server for Claude Code hooks, reader of Codex's own records
 ├── work.js          workflows, results and commitments, kept in a file on this computer
 ├── desktop.js       chat-app events from the UIA watcher
 ├── native.js        Win32 via koffi FFI (foreground window, full-screen detection)
 ├── quiet.js         per-app toast silencing (HKCU), restored after focus
 ├── mail.js          OAuth PKCE (Google, Microsoft), IMAP, iCal
 ├── integrations.js  Todoist, GitHub, Linear, Notion, Jira
 ├── mac.js           everything that differs on a Mac: front window, Keychain, sign-in item, updates
 └── electron-updater (GitHub Releases, Windows)
Renderer (renderer/)  hub UI, three.js mascot, focus recap, splash
Native helpers (hook/) C# executables for Windows built with the .NET Framework compiler:
                       orbomi-hook (agent events, offline queue) and orbomi-watch (UI Automation)
Browser extension (extension/)  site blocking, chat-site status, localhost bridge
Web companion (web/)  PWA on Firebase Hosting, Firestore REST sync
```

## Tech stack

Electron 44, electron-builder 26, electron-updater 6, three.js r128, koffi (FFI), imapflow, C# / .NET Framework UI Automation, Chrome MV3 extension, Firebase Hosting and Firestore (REST), Playwright for extension and interface tests, GitHub Actions for the Mac build and its tests.

## Building from source

```powershell
npm install
copy oauth.example.json oauth.json   # add your own OAuth desktop client IDs
npm start
npm run demo          # a made-up company of 12 people, nothing is sent
npm run build:win     # NSIS installer, portable build and MSI (tools/build.js)
npm run deploy:web    # web companion
```

On a Mac, `node tools/mac/build.js` builds the app. The C# helpers are compiled by `tools/build-hook.js`. Code signing is applied only when a local signing configuration exists outside the repository.

### Tests and QA

```powershell
npm run selftest                          # drives the UI and captures screenshots
node tools/ext-test.js                    # Playwright end-to-end test of the extension against a mock app
node tools/integrations-test.js           # task integrations with mocked fetch
node tools/desk-test.js                   # UI Automation watcher replay
node tools/work-test.js                   # rules of the workflows, and what is written on the disk
node tools/week-test.js                   # rules of the weekly commitments
node tools/recap-test.js                  # agent states and rules of the focus recap
node tools/work-ui-test.js                # workflows in the real app, with real clicks (Playwright)
node tools/contrast-test.js               # words of the Agents page readable by day and by night
node tools/recap-ui-test.js               # a whole focus and its recap in the real app
node tools/sat-check.js                   # geometry check for the 3D mascot's orbiting elements
```

## Status

Version 0.9.9, released on 1 January 2027 for Windows and Mac. Orbomi is in beta and updates itself on both.

Known gaps:
- Builds are not code-signed.
- The Google OAuth app is unverified, and Microsoft sign-in is not finished.
- Phone-sync data is protected by an unguessable document ID rather than encrypted.
- Tests run automatically on GitHub's Macs only. On Windows they are started by hand.
- Named accounts for a company, and the pages a manager would read, are written but switched off (`LIVE` in `company.js`). `npm run demo` shows them with made-up data.

## Future work

- Code signing and a verified OAuth app.
- End-to-end encryption for phone sync.
- Automatic tests on Windows too.
- Agent support beyond Claude Code and Codex.

## Privacy

On Windows, window titles are read on the PC to spot distracting sites and never leave it. Workflows stay in a file on your computer: the names you give, counters and times, never what was asked or answered. Phone sync stays off until you turn it on, and then shares only tasks, focus length, the focus timer and focus totals.

_Orbomi was called Vulqen until version 0.8.8, and Veyra before 0.6. Old links, installs, data and the browser extension keep working and update on their own._

## License

No license has been granted: all rights reserved. The source is published for review.

## Contributing

Orbomi is made by Conditra, a student team: Dastan, Elyas and Walker. The code is written with AI coding agents, Claude Code and Codex. Start with [AGENTS.md](AGENTS.md) and [docs/COLLAB.md](docs/COLLAB.md).
