# Requirements for an app on the starter

This is the specification. An app that meets it gets the shared look, sync, sign-in, tests, release automation and the weekly updates from the starter without surprises. [BUILDING.md](BUILDING.md) is the how-to, [ARCHITECTURE.md](ARCHITECTURE.md) explains the parts, [UPDATING.md](UPDATING.md) covers updates.

`npm run check:starter` checks most of this and runs in CI (`check.yml`). **MUST** is checked as a failure, **SHOULD** as a warning or by hand.

## 1. Repository
- MUST be made from the starter, with the repo name equal to the folder name and `package.json` `name`.
- MUST have: `LICENSE` (MIT unless there is a reason), `README.md`, `AGENTS.md` with `CLAUDE.md` a symlink to it, `index.html`, `public/icon.svg`, `public/icon-512.png`, `src/brand.ts`, `src/model.ts`, `src/shell.css`, `src/styles.css`.
- MUST have the four workflows from the starter: `deploy.yml`, `check.yml`, `sync-starter.yml` and, when the app has a Tauri shell, `release.yml`. They are managed files: identical to the starter's.
- MUST have `.starter.json` (written by the sync) and `scripts/sync-starter.mjs`, `scripts/check-starter.mjs`.
- MUST keep secrets out of the repo. OAuth client IDs are public and may be in `brand.ts`.
- SHOULD have `.usage-badge/` committed, so the README badges work (`npm run hook`).

## 2. Naming and versions
- MUST run `scripts/rename.mjs` once so that `brand.ts`, `package.json`, `index.html` and the Tauri and Android names agree. No starter names left (`Starter`, `md3-starter`, `md3starter`, the starter's repo link).
- MUST use `major.minor.patch` in `package.json` `version`. It is the only version: `tauri.conf.json` has `"version": "../package.json"`.
- MUST release only by bumping that version on `main`. No manual tags, no other release workflow. The tag is `v<version>`.
- MUST set the Tauri `identifier` once and never change it (reverse-domain, lower case). It is the app's identity on Android and macOS.

## 2b. Icon
- MUST have its own app icon, not the starter's. One artwork, used everywhere: `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` (the PWA and browser), and, with a Tauri shell, the generated `src-tauri/icons/` and the Android launcher icons (`npx tauri icon public/icon-512.png`).
- MUST keep the artwork inside the middle two thirds of the 512 px square (Android crops the edges), and set the Android adaptive-icon background colour to match (`src-tauri/gen/android/app/src/main/res/values/ic_launcher_background.xml`).
- MUST check the icon on a real home screen or the emulator before the first release. `npm run check:starter` fails while any icon is still the starter's.

## 3. Files the app owns and files the starter owns
- MUST NOT edit managed files in the app (`starter.json`, `managed`). Change the starter and release it, or list the file in `.starter-ignore` with a reason in a comment. `npm run check:starter` fails when a managed file differs from the synced version.
- MUST keep what managed code imports from app files: `model.ts` exports `State`, `DATA_README`, `toFiles`, `fromFiles`, `isDataPath`, `mergeFile`, `mergeState`, `emptyState`; `store.tsx` exports `useStore()`; `brand.ts` exports `BRAND`; `icons.ts` exports `icon()`; `gacbKinds.ts` exports `GACB_KINDS`, the label, tick field and record fields of every kind in `model.ts` (used by the share dialog).
- Watched files (`src-tauri/`, `main.tsx`, `store.tsx`, `App.tsx`, `styles.css`, `views/Settings.tsx`, `icons.ts`) are the app's, but the sync reports when the starter's version differs. Read the release notes.

## 4. Data
- MUST give every record `id`, `updatedAt` and, once deleted, `deleted: true`. Deletes are tombstones, never removals.
- MUST change data only through `put` and `remove` from `useStore()`. They set `updatedAt`, record undo and schedule the sync.
- MUST keep `model.ts` and `syncCore.ts` free of React and browser APIs, with `.ts` import suffixes, so `npm test` runs in Node.
- MUST write one JSON file per kind into `<folder>/` of the user's repo, and keep `DATA_README` accurate: it is the description for people and AI agents.
- MUST keep sample records marked `sample: true` and out of the synced files.
- MUST treat repo data as untrusted: render it as React text. `dangerouslySetInnerHTML` only for bundled icon SVGs.
- MUST hide what `allowed(cfg, kind)` from `sync.ts` does not allow: the person may be using data shared by someone else.
- MUST NOT offer a plain share link for private data. The relay can read it; use an encrypted shared space.
- SHOULD keep text that several people edit at once split into several records, because merging is per record.

## 5. UI
- MUST use mtrl components registered in `main.tsx` with their stylesheets, and the `--mtrl-sys-*` tokens. No hard-coded colours in components.
- MUST use the shell: `AppShell` (top bar, bottom bar under 600 px, rail from 600 px), `Empty`, `Fab`, `Section`, `Dialog`.
- MUST put app styles in `styles.css`, imported after `shell.css`. `shell.css` is in `@layer shell`, so app rules override it without `!important`. Never edit `shell.css`.
- MUST use Material Symbols through `icons.ts`. No emoji, no icon fonts.
- MUST have Settings with sync (`ConnectSteps`), Appearance (theme, light or dark, contrast) and About (web content and app shell versions). An app may pass its own `labels` for another language. A local-only app with no sync may leave Settings out and then lists the skipped files in `.starter-ignore`.
- MUST work offline, installed as a PWA, at 412 px and 1280 px wide with no horizontal overflow.
- SHOULD set the default theme in `brand.ts` and the same import in `main.tsx`. Forest is the default.
- Text: short plain sentences, no hype words, no emoji.

## 6. Security
- MUST keep the generated Content Security Policy. A new external host goes into `connect-src` or `img-src` in `vite.config.ts` (managed: through the repository variable `VITE_CSP_CONNECT`, or ask for a change in the starter).
- MUST NOT put tokens in the repo, logs or URLs. Tokens stay on the device.
- MUST list `http://127.0.0.1` (loopback) as a callback on each provider app and in the relay's `ALLOWED_ORIGINS` before shipping a Tauri shell. Until then only access tokens work in the shell.

## 7. Tests
- MUST pass `npm test` (model and sync, in Node) and `npm run test:ui` (Playwright, phone and desktop). New kinds and merge rules get cases in `scripts/check.mjs`; each main flow gets a test in `tests/`.
- MUST pass `npx tsc --noEmit` (part of `npm run build`).
- SHOULD run `npm run test:host` against a real git server before a release, and `test:tauri` and `test:android` when the shell changed.

## 8. Releases and signing
- MUST run `scripts/setup-release.sh` once: it creates a signing key for this app, stores it as the secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_PASSWORD`, `ANDROID_KEY_ALIAS`, enables Pages and lets Actions open pull requests.
- MUST use one key per app and keep it for the life of the app. Back up `~/.config/appdev/android-keys/`.
- MUST NOT fork `release.yml`. To ship one platform only, set the repository variable `RELEASE_PLATFORMS` (`android` or `macos`).
- MUST have the release produce `<repo>-<version>-android.apk` and `<repo>-<version>-macos-arm64.dmg` on a GitHub Release. The DMG is ad-hoc signed; the README tells users to run `xattr -dr com.apple.quarantine`.
- MUST deploy the web app from `main` by `deploy.yml` (Pages, source GitHub Actions).

## 9. README and docs
- MUST follow [README.template.md](README.template.md): hero image, title, badges (deploy, licence, data in your git repo, built with Claude, tokens, energy), a short description, links to the app and sections, screenshots from `docs/img/`, then `## Install`, `## Your data`, `## Features`, `## About this project`, `## For developers`, `## Licence`. No `{{placeholders}}` left.
- MUST say in the README what was written by an AI assistant and how it was checked.
- MUST keep `AGENTS.md` current: what the app is, commands, the rules above that matter for an agent, the layout.
- SHOULD add `docs/` pages for anything an agent or a person needs that the README is too short for. Keep screenshots current (`npm run screenshots`).

## 10. Updates
- MUST keep `sync-starter.yml` and the repository setting *Allow GitHub Actions to create and approve pull requests* on. Review and merge the weekly pull request; do not let it age.
- MUST NOT pin the app to an old starter by ignoring most managed files. If a file does not fit the app, say why in `.starter-ignore`, and consider changing the starter instead.

## Checklist for a new app
1. Copy, `npm install`, `node scripts/rename.mjs ...`
2. Icon (`npx tauri icon`), theme, data model, views, tests.
3. `node scripts/sync-starter.mjs` (records the starter version), commit `.starter.json`.
4. `scripts/setup-release.sh`.
5. README from the template, screenshots, badges.
6. `npm run check:starter && npm test && npm run test:ui`.
7. Bump the version on `main`.
