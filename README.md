<p align="center"><img src="docs/img/wide.png" alt="The starter: tasks, items and an inbox in a Material 3 Expressive layout" width="100%"></p>

# md3-git-app-starter

<p>
<a href="https://github.com/barton-muller/md3-git-app-starter/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/barton-muller/md3-git-app-starter/actions/workflows/deploy.yml/badge.svg"></a>
<a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
<img alt="Data in your git repo" src="https://img.shields.io/badge/data-your%20git%20repo-orange">
<img alt="Built with Claude" src="https://img.shields.io/badge/built%20with-Claude-blueviolet">
<a href="docs/DEVELOPMENT.md#usage-badge"><img alt="AI tokens used" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fbarton-muller%2Fmd3-git-app-starter%2Fmain%2F.usage-badge%2Ftokens.json"></a>
<a href="docs/DEVELOPMENT.md#usage-badge"><img alt="Estimated energy" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fbarton-muller%2Fmd3-git-app-starter%2Fmain%2F.usage-badge%2Fenergy.json"></a>
</p>

A repo that makes starting a small app easy and consistent. You get the app **and** everything around it: a Material 3 Expressive layout, sync into a git repo the user owns, themes, tests, a web deploy, and signed Android and Mac apps built by CI when you bump a version. No server, no account, nothing to host.

**[Open the demo](https://barton-muller.github.io/md3-git-app-starter/)** &nbsp;·&nbsp; [What you get](#what-you-get) &nbsp;·&nbsp; [Start a new app](#start-a-new-app) &nbsp;·&nbsp; [Make it yours](#make-it-yours) &nbsp;·&nbsp; [For developers](#for-developers)

<p align="center">
<img src="docs/img/panel-tasks.png" width="24%" alt="Tasks">
<img src="docs/img/panel-items.png" width="24%" alt="Items with icons">
<img src="docs/img/panel-inbox.png" width="24%" alt="Inbox">
<img src="docs/img/panel-settings.png" width="24%" alt="Settings with the theme picker">
</p>

## What you get

- **UI:** React 19 and [mtrl](https://md3.io), Material 3 Expressive web components. A labelled bottom bar on phones and a navigation rail from 600 px. Three example views: tasks, items with icons, inbox.
- **Themes:** twelve mtrl themes (forest by default), light, dark or system, three contrast levels. Picked in Settings, Appearance, loaded only when chosen.
- **Your data in your git repo:** JSON records, merged per record by [git-as-backend](https://github.com/barton-muller/git-as-backend). GitHub, GitLab, Codeberg, or an access token for Forgejo, Gitea and GitLab servers. Everything also lives on the device, so it works offline.
- **Installable:** a PWA, plus an optional [Tauri 2](https://tauri.app) shell for Android and macOS. In the shell, sign-in opens the system browser.
- **Release automation:** bump `version` in `package.json` and push. CI builds a signed APK and a DMG and attaches them to a GitHub Release. Obtainium can follow it.
- **Tests:** model and sync, phone and desktop UI (Playwright), two-device sync against a real git server, and launch tests for the desktop and Android shells.
- **Versions in Settings:** the web content build and the installed app shell, so you can see when they drift apart.
- **Updates from the starter:** apps made from it get a weekly pull request with the starter's newer shared files (workflows, sign-in, layout, shells). Your own files are never touched. [How](docs/UPDATING.md).
- **Rename in one command:** `scripts/rename.mjs` sets name, data folder, app identifier and Android package.
- **Claude usage badges:** tokens, cost and an energy estimate from your own Claude Code logs, refreshed on every commit by a hook.

A new install shows sample data. It is marked `sample` and never written to the repo.

## Start a new app

1. *Use this template* on GitHub (or copy the folder), clone it, `npm install`.
2. `node scripts/rename.mjs --name "My App" --id com.example.myapp --repo you/my-app --tagline "One line"`
3. `npm run dev`. Replace the example views and data kinds (below). Replace the icon in `public/`.
4. When it is ready: `scripts/setup-release.sh` once (signing key, secrets, Pages), then push to `main`. Bump `version` to release the apps.
5. Copy [docs/README.template.md](docs/README.template.md) over this file and fill it in.

What an app must meet: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) (`npm run check:starter` checks it). Step by step, with the rules and the traps: [docs/BUILDING.md](docs/BUILDING.md). How it all works: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Notes for AI agents: [AGENTS.md](AGENTS.md).

## Make it yours

1. `src/brand.ts`: name, `storage` (browser storage prefix), `folder` (folder in the data repo), `theme`.
2. Replace the example views in `src/views/` and the data kinds in `src/model.ts`. Every record needs `id`, `updatedAt` and, once deleted, `deleted: true`. Change data only through `put` and `remove` from `useStore()`, so sync and undo work.
3. Add a view: create the component, add its id to `IDS` and `TITLES` and a tab to `views` in `src/App.tsx`.
4. Default theme: set `theme` in `brand.ts` and import the same `mtrl/themes/<name>` in `src/main.tsx`. Other themes: listed in `src/theme.ts`.
5. Icons: add a Material Symbols name to the glob in `src/icons.ts`.
6. Another mtrl component: call its `define*()` and import its stylesheet in `src/main.tsx`. Only what you register is bundled.
7. App icon: replace `public/icon-512.png`, then `npx tauri icon public/icon-512.png`.

## For developers

```
npm install
npm run dev          # http://localhost:5173
npm test             # model and sync checks, no network
npm run test:ui      # Playwright, phone and desktop
npm run build
npm run screenshots  # refresh docs/img for the README
```

| Path | What it holds |
|---|---|
| `src/model.ts`, `src/syncCore.ts` | Data model and three-way merge. No React or browser APIs, so `npm test` runs them in Node |
| `src/sync.ts`, `src/store.tsx`, `src/auth.ts` | Connecting a repo, app state, sign-in (browser or system browser) |
| `src/theme.ts`, `src/about.ts`, `src/signedIn.ts` | Appearance, version display, the page shown after browser sign-in |
| `src/AppShell.tsx`, `src/shell.css`, `src/views/` | Layout, shared styles, example views, Settings and the sync steps |
| `src-tauri/` | Android and macOS shell (Tauri 2) |
| `.github/workflows/` | `deploy.yml` (Pages), `release.yml` (APK and DMG), `check.yml` (tests on pull requests), `sync-starter.yml` (weekly update from the starter) |
| `scripts/` | Tests, `setup-release.sh`, screenshots |
| `starter.json`, `scripts/sync-starter.mjs` | Which files apps take over from the starter, and the tool that does it |
| `docs/` | [Requirements](docs/REQUIREMENTS.md), [building an app](docs/BUILDING.md), [how it works](docs/ARCHITECTURE.md), [updating apps](docs/UPDATING.md), [setup](docs/SETUP.md), [development notes](docs/DEVELOPMENT.md), [README template](docs/README.template.md) |

Limits: data is a few JSON files, not for uploads or heavy writes. Files in the repo are not encrypted, so use a private repo. mtrl is pre-1.0 and pinned in `package.json`.

## About this project

Made by one person with Claude, an AI assistant, which wrote most of the code from the author's instructions. The token and energy badges come from a log of that work and cover the whole workspace the starter and its apps were built in, not this repo alone; the assumptions are in [DEVELOPMENT.md](docs/DEVELOPMENT.md#usage-badge). The model, sync and shells have automated tests; the interface is checked by hand and with screenshots, so expect rough edges. Issues and pull requests are welcome.

## Licence

[MIT](LICENSE).
