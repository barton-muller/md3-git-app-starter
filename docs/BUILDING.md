# Building an app on the starter

The requirements are in [REQUIREMENTS.md](REQUIREMENTS.md); this page is the walk-through from an empty copy to a released app. Each step says which files you touch. How the pieces work is in [ARCHITECTURE.md](ARCHITECTURE.md).

## 0. Tools
- Node 22 or newer, and npm.
- For the Tauri apps on your own machine: Rust, and for Android the Android SDK, NDK 30 and JDK 21. In this workspace they come from `~/.config/home-manager` (Nix) and `~/dev/appdev/env`. CI has its own, so you can skip them and let CI build.
- Python through `uv` only for the usage badges.

## 1. Make the copy
On GitHub, *Use this template*, or copy the folder and `git init`. Clone it, then:

```
npm install
node scripts/rename.mjs --name "My App" --id com.example.myapp --repo you/my-app --tagline "What it does in one line"
```
`rename.mjs` sets the name, the data folder name, the browser storage prefix, the repo link, `package.json` name, page title, the Tauri product name and identifier, and the Android package. Optional flags: `--short`, `--folder`, `--storage`. Run it once, early. The identifier cannot change after you release, because it is the app's identity on Android and macOS.

Then `npm run dev` and open http://localhost:5173.

## 2. Pick the look
- **Theme:** `theme` in `src/brand.ts`, and the same name in the `mtrl/themes/<name>` import in `src/main.tsx`. Users can still change it in Settings, Appearance. The list is in `src/theme.ts`.
- **Icon (required, see [REQUIREMENTS.md](REQUIREMENTS.md)):** replace `public/icon.svg` and `public/icon-512.png` (also `icon-192.png`, `apple-touch-icon.png`). Then make the Tauri icons: `npx tauri icon public/icon-512.png`. For a good Android icon keep the artwork inside the middle two thirds: Android crops the edges. The adaptive icon's background colour is `src-tauri/gen/android/app/src/main/res/values/ic_launcher_background.xml`.
- **Colours in the page head:** `theme-color` in `index.html` and `theme_color` in `vite.config.ts`.

## 3. Define your data
In `src/model.ts`:
1. Declare your record types. Each extends `Rec` (`id`, `updatedAt`, optional `deleted`, `sample`).
2. Add them to `State`, `KINDS` and `emptyState`. Each kind becomes a file `<kind>.json` in the data folder.
3. Update `DATA_README` so people and agents know the format.

Rules that keep sync correct:
- Change data only through `put(kind, partial)` and `remove(kind, id)` from `useStore()`. Passing an `id` updates that record; leaving it out creates one.
- Deleting is `remove`, which writes a tombstone. Never delete from the maps yourself.
- Keep `model.ts` and `syncCore.ts` free of React and browser APIs, with `.ts` import suffixes, so `npm test` runs them in Node.
- Anything a user could edit offline on two devices must be a field of a record, because merging is per record, newest `updatedAt` wins. For text that two people edit at once, split it into several records.

`src/sample.ts` is the data a new install shows. Records carry `sample: true`.

## 4. Build the screens
- A view is a component in `src/views/`. It reads `state` and calls `put` and `remove` from `useStore()`.
- Add it to `IDS` and `TITLES` and to the `views` list in `src/App.tsx` (id, label, icon, optional badge).
- Use `Empty`, `Fab` and `Section` from `src/ui.tsx`, and `Dialog` for modals.
- Components are mtrl web components (`<m-button>`, `<m-textfield>`, `<m-checkbox>`, `<m-list>` and so on). For each new one: add its `define*()` to the array in `src/main.tsx` and import its stylesheet (`mtrl/elements/css/<name>`). Catalogue and attributes: https://md3.io.
- Style with `--mtrl-sys-*` tokens in `src/styles.css`. No hard-coded colours. Do not edit `src/shell.css`: it is shared with every app and updated from the starter. It sits in a CSS layer (`@layer shell`), so anything you write in `styles.css` overrides it, with no `!important` and no extra specificity. Example: `.card { border-radius: 28px; }` in `styles.css` rounds every card in the app, and the next sync does not undo it.
- Icons: add the Material Symbols name to the glob in `src/icons.ts` and use `icon('name')`.
- Another language: `<Appearance labels={{ title: 'Uiterlijk', theme: 'Thema', mode: 'Licht of donker', contrast: 'Contrast', words: { light: 'Licht', dark: 'Donker', system: 'Systeem' } }} />` and `<About labels={{ title: 'Over', source: 'Broncode', web: 'Webinhoud', shell: 'App', browser: 'geen (in een browser)' }} />`. The sync steps in Settings (`views/connect/`) are English for now.
- Render anything from the repo as React text. Never use `dangerouslySetInnerHTML` with repo data.

Layout rules the shell already handles: the bottom bar below 600 px, the rail above, safe areas, the FAB position. Check your screens at 412 px and 1280 px wide.

## 5. Test
- `npm test` runs `scripts/check.mjs`: your model, the merge and a two-device sync over fake hosts. Update it when you change the model: add cases for the new kinds and for any merge rule of your own.
- `npm run test:ui` runs `tests/ui.spec.ts` with Playwright on phone and desktop. Add a test per main flow.
- Against a real server: in `~/dev/appdev/env` run `nix develop`, then `gitea-up`; then `npm run test:host` and `npm run test:ui:host`. See [ARCHITECTURE.md](ARCHITECTURE.md#tests).
- The shells: `npm run test:tauri` and `npm run test:android`.

## 6. Sign-in apps (your own, or the author's defaults)
The starter ships public client IDs that belong to the author. They work for development. For an app you publish, register your own GitHub App, and GitLab and Codeberg applications, using git-as-backend's [OAUTH-APPS.md](https://github.com/barton-muller/git-as-backend/blob/main/docs/OAUTH-APPS.md), and a relay (a Cloudflare Worker, also in that repo). Set the values in `src/brand.ts` or as the repository variables `VITE_GH_CLIENT_ID`, `VITE_GH_RELAY`, `VITE_GH_APP_SLUG`.

For the Tauri apps register `http://127.0.0.1` as a callback URL on each provider app (GitHub allows wildcard matching for the port; GitLab and Codeberg may want exact ports), and add `http://127.0.0.1`, `tauri://localhost` and `http://tauri.localhost` to the relay's `ALLOWED_ORIGINS`. Until then, access tokens work everywhere.

## 7. Deploy the web app
Push to GitHub. In *Settings, Pages, Source* choose GitHub Actions (or run `scripts/setup-release.sh`, which does it). Every push to `main` runs `deploy.yml`: install, test, build, publish to `https://<you>.github.io/<repo>/`. For a self-hosted git server people connect with a token, add `VITE_CSP_CONNECT="https://git.example.org"` as a repository variable.

## 8. Release the apps
Once:
```
scripts/setup-release.sh        # makes the Android key, sets the secrets, enables Pages and the pull-request permission
```
Back up `~/.config/appdev/android-keys/`. If the key is lost, installed copies can never be updated.

Then, for each release: bump `version` in `package.json`, push to `main`. `release.yml` builds the Android APK (signed) and the macOS DMG and publishes a GitHub Release `vX.Y.Z`. Try it without publishing: Actions, *Release*, *Run workflow*, leave *Publish* off.

Install:
- **Android:** download the APK, or add the repo's URL in [Obtainium](https://obtainium.imranr.dev) to get updates.
- **macOS:** open the DMG, copy the app to Applications, then run `xattr -dr com.apple.quarantine /Applications/<App>.app` once, or right-click, Open. The DMG is only ad-hoc signed because Apple's notarization needs a paid account.

Android's update check needs a higher version each time, which a version bump gives (the version code is derived from `major.minor.patch`).

## 9. README and badges
- Copy [README.template.md](README.template.md) over `README.md` and fill the `{{...}}` fields. Replace the screenshots: edit `scripts/screenshots.mjs` for your views, then `npm run build && npm run screenshots`.
- Badges: `npm run hook` once per clone installs a pre-commit hook that refreshes `.usage-badge/`; commit those files. The usage log is per folder name, so start your Claude Code sessions in the app's own folder if you want numbers for the app alone.

## 10. Stay current
Updates to the starter come to your repo as a pull request every week ([UPDATING.md](UPDATING.md)). Do not edit files the starter manages; edit your own files, and send changes to shared files to the starter.

## Troubleshooting
| Symptom | Cause and fix |
|---|---|
| Blank window when running a Tauri debug binary | It loads the dev server. Run `npm run dev` too, or use a release build |
| `Command plugin:oauth\|start not allowed by ACL` | The capabilities file needs `oauth:allow-start` and `oauth:allow-cancel` (it has them in the starter) |
| Sign-in in the Tauri app opens the browser but never returns | `http://127.0.0.1` is not a callback URL on the provider app, or not in the relay's `ALLOWED_ORIGINS` |
| Android build says `platform 37` missing | Install `platforms;android-37.0` (CI does) |
| Android build says the NDK is invalid | Set `NDK_HOME` to the NDK folder, version 30.0.16248370 |
| Release finished but no Android APK | The signing secrets are missing: run `scripts/setup-release.sh` |
| Android update will not install over the old one | Signed with a different key. Uninstall once, then keep the same key |
| Top bar draws over page content | A custom element without a stacking order; `shell.css` already puts the bar at `z-index: 80` |
| Data not appearing on another device | Records from the repo are read at sync. Check Settings shows the same repo and that both devices synced |
