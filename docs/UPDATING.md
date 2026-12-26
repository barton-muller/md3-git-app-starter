# Keeping an app up to date with the starter

An app made from the starter is a copy. To get later fixes and features without merging two unrelated histories, the starter says which files it **manages**. A script copies those files into the app and leaves everything else alone.

## File ownership

`starter.json` in the starter lists three groups.

- **Managed:** owned by the starter. Updated by the sync. Do not edit them in an app; change the starter instead. Examples: the workflows, `scripts/` tools, `src/theme.ts`, `src/auth.ts`, `src/sync.ts`, `src/syncCore.ts`, `src/AppShell.tsx`, `src/shell.css`, `src/views/connect/`, `src/views/settings/`, the Android `MainActivity.kt` and Gradle files.
- **Watched:** owned by the app, but the starter has a version too. The sync never touches them and only lists the ones that differ. Examples: `src-tauri/` (Rust, plugins, capabilities, `tauri.conf.json`), `src/main.tsx`, `src/store.tsx`, `src/App.tsx`, `src/styles.css`, `src/views/Settings.tsx`, `src/icons.ts`.
- **Yours:** everything else (`src/brand.ts`, `src/model.ts`, `src/views/*`, `src/sample.ts`, `public/`, `README.md`, the tests that check your model).

`package.json` is merged: the starter's scripts and its dependency versions (git-as-backend, mtrl, React, Tauri packages and the dev tools) replace the app's. The app's other entries stay.

The app's own identifier replaces the starter's inside copied files, so Android paths and package names stay correct.

### What managed files expect from yours
Managed code imports a few names from files you own. Keep them when you change them:
- `src/model.ts`: `State`, `DATA_README`, `toFiles`, `fromFiles`, `isDataPath`, `mergeFile`, `mergeState`.
- `src/store.tsx`: `useStore()` with `cfg`, `setCfg`, `auth`, `refreshAuth`, `status`, `sync`, `lastSynced`, `message`, `canEdit`, `enterSpace`, `leaveSpace`.
- `src/brand.ts`: `BRAND` with `name`, `short`, `tagline`, `storage`, `folder`, `repo`, `theme`, `auth`.
- `src/icons.ts`: `icon(name)`.

### Moving to 0.4.0 (shared spaces)
0.4.0 replaces share links per kind of record by encrypted shared spaces ([ARCHITECTURE.md](ARCHITECTURE.md)). Old links stop working in the new app: end them first, with *Revoke* in the old version. By hand, in files your app owns:
- `src/store.tsx`: take over `canEdit`, `enterSpace`, `leaveSpace` and the two checks in `sync` that drop a result when the data was switched.
- `src/App.tsx`: `JoinSpaceDialog` and `readJoin` from `./views/gacb/Space` instead of the names from `ShareSteps`.
- `src/views/Settings.tsx`: `ShareCard` from `./gacb/Space`, and `cfg?.kind !== 'space'`.
- Your views: replace what looked at `cfg.shares` by `canEdit` from `useStore()`.
- `vite.config.ts` is managed unless you ignored it: it now also allows the relay's address.
- Delete `src/gacbKinds.ts`, `src/views/gacb/ShareSteps.tsx` and `scripts/check-gacb.mjs`. The sync does not delete files.

## How updates arrive

1. The starter ships a release (a tag `vX.Y.Z`, with release notes that say what changed and whether any manual step is needed).
2. In each app, the workflow `.github/workflows/sync-starter.yml` runs every Monday (and on demand: Actions, *Sync starter*, *Run workflow*). If a newer release exists it opens a pull request titled "Sync with starter vX.Y.Z" on a branch `starter-sync/vX.Y.Z`. The description lists what was updated, added, changed in `package.json`, skipped, and which watched files differ.
3. You read the pull request, pull the branch, run `npm test` and look at the app. Merge it. A merge to `main` deploys the web app. If the version in `package.json` is bumped, it also builds the apps.

Pull requests made by the workflow do not trigger other workflows (a GitHub rule), so `check.yml` does not run on them by itself. Close and reopen the pull request to run the checks, or run `npm test` on the branch.

The repository setting *Settings, Actions, General, Allow GitHub Actions to create and approve pull requests* must be on. `scripts/setup-release.sh` turns it on.

## Run it by hand

```
node scripts/sync-starter.mjs --dry      # what would change; writes nothing
node scripts/sync-starter.mjs            # update to the newest release
node scripts/sync-starter.mjs --ref v0.3.0
npm install && npm test
```
The script records the version it synced to in `.starter.json` (commit it). Other keys in that file are kept, for example `"skipChecks": ["hex"]` to switch off a `check:starter` check that does not fit the app (say why in the README or AGENTS.md).

## An app made before this existed

Copy the script in once and run it. It brings in the workflow, so updates continue by themselves.
```
mkdir -p scripts
curl -fsSL https://raw.githubusercontent.com/barton-muller/md3-git-app-starter/main/scripts/sync-starter.mjs -o scripts/sync-starter.mjs
node scripts/sync-starter.mjs --dry
node scripts/sync-starter.mjs
```
The first sync is the biggest, because the app has drifted from the starter. Do it on a branch and read the diff. Things to check:
- **Your own edits in managed files** are overwritten. Put a line per file you want to keep into `.starter-ignore`, then redo the sync. If you need a change to a managed file, make it in the starter instead so every app gets it.
- **The style split.** The starter moved the shared styles from `styles.css` into `shell.css`, and Settings into `Settings.tsx` plus `settings/Appearance.tsx` and `settings/About.tsx`. In an older app: add `import './shell.css';` before `import './styles.css';` in `src/main.tsx`; delete from `styles.css` the rules that are now in `shell.css`; and in `src/views/Settings.tsx` use `<Appearance />` and `<About />`.
- **Data model names.** If `DATA_README` or the other names listed above live elsewhere in your app, export them from `model.ts`.
- **Tauri.** Compare the watched files in `src-tauri/` with the starter by hand: plugins (`opener`, `oauth`), capabilities and the Android manifest.
- Run `npm install`, `npm test`, `npm run build`, then try the app.

`.starter-ignore` takes one path or glob per line (to keep one `package.json` entry out of the merge, write `package.json#dependencies.git-as-backend` or `package.json#scripts.test:android`) (`*` within a folder, `**` across folders), with `#` comments.

## Releasing the starter itself

Changes that apps should get go into the starter's `main`, with a note in the commit. To publish: bump `version` in the starter's `package.json` and push. The release workflow builds and tags `vX.Y.Z`, and apps pick up that tag. Say in the release notes if apps need a manual step, such as a Tauri capability or a new callback URL. Anything under "watched" that changes is a manual step.

Because the pipeline files are managed, a fix to the release workflow (a new runner image, a new SDK name) reaches every app with the next sync.
