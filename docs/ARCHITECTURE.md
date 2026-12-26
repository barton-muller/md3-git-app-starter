# How the stack works

This page explains how the pieces fit, in the order data and requests travel. For the steps to build an app, see [BUILDING.md](BUILDING.md). For updates from the starter, see [UPDATING.md](UPDATING.md).

## The idea

A small app that needs no server. The app is static files on GitHub Pages. The user's data is JSON files in a git repo the user owns. The browser (or the Tauri app) talks straight to the git host. Everything is also kept on the device, so the app works offline and syncing is a background step.

```
 device                                         the user's git host
┌─────────────────────────────────┐             ┌──────────────────────┐
│ React UI (mtrl components)       │             │ private repo         │
│   │ put / remove                 │   commits   │   <folder>/tasks.json│
│ store.tsx  ── IndexedDB (local)  │ ◄─────────► │   <folder>/items.json│
│   │ autosync                     │  git-as-    │   <folder>/README.md │
│ syncCore ── three-way merge      │  backend    └──────────────────────┘
│ auth ── token (GitHub via relay) │
└─────────────────────────────────┘
 static files from GitHub Pages; optional Tauri shell for Android and macOS
```

## Layers

| Layer | Files | Job |
|---|---|---|
| UI | `src/AppShell.tsx`, `src/views/`, `src/shell.css`, `src/styles.css` | Layout and screens, drawn with mtrl web components |
| State | `src/store.tsx`, `src/storage.ts` | The app state, `put` and `remove`, undo and redo, autosync, saved on the device |
| Model | `src/model.ts` | The record kinds, how they become files, how two copies merge |
| Sync | `src/syncCore.ts`, `src/sync.ts` | One merge-and-commit round against the repo |
| Sign-in | `src/auth.ts`, `src/signedIn.ts`, `src/views/connect/` | Getting a token and choosing a repo |
| Appearance | `src/theme.ts`, `src/views/settings/Appearance.tsx` | Theme, light or dark, contrast |
| Shell | `src-tauri/` | Optional Android and macOS app around the same web build |
| Pipeline | `.github/workflows/`, `scripts/` | Deploy, release, tests, rename, sync from the starter |

## Data model

`src/model.ts` has no React and no browser APIs, so `npm test` runs it in Node.

- Each kind of data (tasks, items, inbox) is a map of records by id. Every record has `id`, `updatedAt` (epoch milliseconds) and, once deleted, `deleted: true`.
- Deleting writes a tombstone (`deleted: true` plus a new `updatedAt`). A record is never removed, otherwise a device that still has it would bring it back.
- On disk, each kind is one file in the app's folder of the data repo: `<folder>/tasks.json` and so on, sorted by id so diffs are small. A `README.md` in the folder describes the format for people and AI agents.
- Sample records (`sample: true`) show on a fresh install and are never written to the repo.

All changes go through `put` and `remove` from `useStore()`. They set `updatedAt`, record an undo step, save to the device and schedule a sync. Writing to state any other way breaks sync and undo.

## Sync

[git-as-backend](https://github.com/barton-muller/git-as-backend) provides the host layer: it reads and writes files in a repo through the host's API (GitHub, GitLab, Codeberg, Forgejo and Gitea) as commits.

One sync round (`syncState` in `src/syncCore.ts`):
1. Take this device's files, the *base* (what the repo looked like at the last sync) and the repo's current files.
2. Merge file by file. Data files merge per record: for each id the newest `updatedAt` wins. Other files use a text merge.
3. If anything changed, write one commit ("Update data") and store the new base.
4. Add the sample records back to the merged state.

The app syncs about 1.5 seconds after an edit, when the window becomes visible, and when the connection returns. A failed sync is retried the same way. Two devices editing different records never conflict. Two edits to the same record resolve to the newer one.

Limits: it is a few JSON files, not a database. Files are not encrypted, so the repo should be private. GitHub can lag a few seconds before a write is readable.

## Sign-in

`src/auth.ts` wires git-as-backend's auth to the app.

- **GitHub:** a GitHub App, OAuth with PKCE. The token exchange needs a secret, so a small Cloudflare Worker (the *relay*) does that one step. The app only knows public values: client ID, relay address, app slug (`src/brand.ts`).
- **GitLab and Codeberg:** PKCE directly, no relay. The redirect goes to the author's home page, which forwards back to the app.
- **Access token:** paste a token for any host, including self-hosted Forgejo, Gitea and GitLab.
- After sign-in the app calls the host with the user's token. The relay never sees data.
- Tokens and sign-in state are in IndexedDB or localStorage on the device.

Inside the Tauri shell the window is not a page the host can redirect to. So the app opens the sign-in in the system browser (`tauri-plugin-opener`) and listens on a loopback address `http://127.0.0.1:<port>/` (`tauri-plugin-oauth`, RFC 8252). The browser shows a themed "You are signed in" page (`src/signedIn.ts`) and the app finishes the sign-in and reloads. This needs `http://127.0.0.1` registered as a callback on each provider app, and `http://127.0.0.1`, `tauri://localhost` and `http://tauri.localhost` in the relay's `ALLOWED_ORIGINS`.

## Sharing with other people

| | Share a list | Encrypted shared space |
|---|---|---|
| For | A cleaning rota, a shopping list | Money, health, anything private |
| Data | Lists in your own repo | A private repo of its own |
| People may | Per kind: tick off, add, delete | Read, or read and change everything |
| They need | The link, and a sign-in or a name | The link and a code |
| Relay is given | Your sign-in token | A token for that one repo |
| Relay can read the data | Yes, it checks each change | No |
| Hosts | GitHub, GitLab, Codeberg | The same, and your own GitLab, Forgejo or Gitea |

### Share a list (gacb)

`src/gacb.ts` and `src/views/gacb/` are an optional add-on for [git-as-backend-central](https://github.com/barton-muller/git-as-backend-central): the owner creates a share link that lets someone else tick off, create or delete records of chosen kinds, without ever receiving the owner's git token. One share per kind is made behind the scenes and bundled into one link. `src/gacbKinds.ts` (app-owned) says which kinds exist, their labels, tick fields and record fields. Settings shows it as *Share a list* once signed in. Joining puts the person's own data aside, as for spaces below. `npm run test:gacb` proves it end to end against a local copy of the central service (needs `git-as-backend-central` next to the repo: `npm install git-as-backend-central@file:../git-as-backend-central --no-save`). An app that does not want it deletes the add-on files and the few `kind === 'gacb'` branches in `sync.ts`.

### Encrypted shared spaces

A shared space is a second set of data, for a group, in a private repo of its own. It is end-to-end encrypted with [git-as-backend-e2e](https://github.com/barton-muller/git-as-backend/tree/main/packages/e2e). People need no account on the git host: they reach it through [git-as-backend-central](https://github.com/barton-muller/git-as-backend-central), which moves ciphertext. The people are trusted, the relay is not.

There is one way to set it up, on purpose:

- **The owner pastes a token for only that repo.** It is checked on the device before the relay gets it (`checkToken`). Repos that are not private and tokens that the host shows to reach more are refused. What the host does not tell counts as fine; the package's README says how exact that is per host. The sign-in token is never used for a space.
- **Each person gets a link and a random code of their own.** The link reaches ciphertext, the code opens it. The app shows them apart and asks to send them by different routes. Nobody can choose a passphrase.
- **People can read, or read and change everything.** Finer permissions would need the relay to read the data.
- **Removing someone** ends their link and encrypts everything with a new key. They keep what they have seen.

On the device: the space replaces what the app shows, and the person's own data is put aside (`personal` in storage) until they leave. The two are never merged, unless the owner chooses to start with a copy. The keys are in IndexedDB and cannot be exported. The recovery code is stored until the owner confirms that it is saved. The list of people is in the space, readable by the owner only.

Files: `src/space.ts`, `src/gacbEndpoint.ts` (the relay's address, also in the Content Security Policy; `VITE_GACB_ENDPOINT` changes it), `src/views/space/`. The relay must list the app's origin in `ALLOWED_ORIGINS`. `git-as-backend-e2e` is not on npm yet, so it is a tarball in `vendor/`. `npm run test:space` runs a plain link, and an owner, a writer and a reader through the built app against the real relay code and a fake GitHub (needs `git-as-backend-central`, with its dependencies, next to this repo; skipped otherwise).

## UI

- **mtrl** (md3.io): Material 3 Expressive web components. Register a component with its `define*()` call and import its stylesheet in `src/main.tsx`; only what you register is bundled. Colours and shapes come from `--mtrl-sys-*` tokens. No hard-coded colours in components.
- **Layout** (`AppShell.tsx`): top bar with actions, a labelled bottom bar on phones, a navigation rail from 600 px, an optional floating pill (`?bar=pill`), and a floating action button.
- **Icons:** inline SVG from Material Symbols through `src/icons.ts`; add a name to its glob to use another icon. No emoji, no icon fonts.
- **Themes** (`src/theme.ts`): twelve mtrl themes, light, dark or system, three contrast levels, set on the root element as `data-theme`, `data-theme-mode`, `data-theme-contrast`. The default theme is bundled; the others load when chosen. The choice is saved on the device.
- **Styles:** two files, loaded in this order. `shell.css` is the shared shell (managed by the starter, wrapped in `@layer shell`). `styles.css` is the app's own, unlayered, so it always wins over the shell, whatever the selector's specificity. To change how a shared part looks, override it in `styles.css`; never edit `shell.css`. Add-on UI such as the sharing dialogs brings its own managed stylesheets (`views/gacb/gacb.css`, `views/space/space.css`, also in the `shell` layer).

## Web app (PWA)

Vite builds to `dist/`. `vite-plugin-pwa` adds a service worker so the app installs and works offline, and updates itself. The build adds a Content Security Policy as a meta tag (GitHub Pages cannot set headers): scripts only from the site, connections only to the git hosts and the relay. A new external host must be added in `vite.config.ts`, or for self-hosted git servers through the repository variable `VITE_CSP_CONNECT`.

Repo data is untrusted. Render it as React text, never as HTML.

## Tauri shell (Android and macOS)

`src-tauri/` wraps the same `dist/` in a native window (Tauri 2, Rust). Nothing in the web code changes, apart from code paths guarded by `'__TAURI_INTERNALS__' in window` (browser sign-in, shell version).

- The web build is embedded in the app (release builds). A debug binary loads the dev server instead.
- `src-tauri/gen/android/` is the generated Android project, kept in git because it has hand edits: `MainActivity.kt` handles screen insets natively, and `build.gradle.kts` reads the signing key from `keystore.properties` (written by CI, never committed).
- Version: `tauri.conf.json` takes `version` from `package.json`. Settings, About shows the web content build (`vX.Y.Z (build <commit>)`) and the app shell version, so you can see when they differ. The web content updates by itself; the shell only when a new release is installed.
- Identifier (`eu.example.app`) is the app's identity on Android and macOS. Changing it later makes a different app. Set it once with `scripts/rename.mjs`.

## Release pipeline

- **Web:** every push to `main` runs `deploy.yml`: install, `npm test`, build, publish to GitHub Pages.
- **Checks:** `check.yml` runs the type check, `npm test` and the Playwright UI tests on every pull request.
- **Apps:** `release.yml` runs when `version` in `package.json` changes on `main` (or by hand, see SETUP). Jobs: `check` (decide), `macos` (DMG, ad-hoc signed), `android` (APK, signed with the app's key from repository secrets), `release` (create a GitHub Release `vX.Y.Z` with both files). Rust and Gradle builds are cached.
- **Android signing:** a stable key per app is needed so updates install over older versions. `scripts/setup-release.sh` creates it and sets the secrets.
- **macOS signing:** none beyond ad-hoc, because Apple's notarization needs a paid developer account. Users clear the quarantine flag once.
- **Updates from the starter:** `sync-starter.yml` opens a pull request weekly when a newer starter release exists ([UPDATING.md](UPDATING.md)).

## Tests

| Command | What it checks | Needs |
|---|---|---|
| `npm test` | Model and merge, and a two-device sync over in-memory fake hosts (GitHub, GitLab, Forgejo) | nothing |
| `npm run test:ui` | Playwright on the production build, phone and desktop: add and delete a task, no overflow, theme picker | browsers installed by Playwright |
| `npm run test:host` | Two devices against a real git server (local Gitea; or GitHub or GitLab with `HOST_URL` and `HOST_TOKEN`) | `gitea-up` from `~/dev/appdev/env` |
| `npm run test:ui:host` | The Settings screen end to end against local Gitea: connect with a token, add a task, sync, check the file in the repo | Gitea running |
| `npm run test:tauri` | Builds and launches the desktop release, checks it starts and a WebView exists | Rust toolchain |
| `npm run test:android` | Builds the debug APK, boots the emulator, installs, launches, checks no crash, takes a screenshot | Android SDK and emulator (home-manager) |

The workspace `env/` folder provides the shared dev shell, the local Gitea, and the helpers used by these tests.

## Claude usage badges

`tools/usage-tracker/` reads local Claude Code transcripts and writes tokens, cost and an energy estimate as small JSON files in `.usage-badge/`, shown as README badges. The project name is the folder Claude Code was started in. `npm run hook` installs a git pre-commit hook that refreshes them. The estimate's assumptions are in `tools/usage-tracker/data/footprint.json`.
