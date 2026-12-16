# Setup

One-time steps for a repo made from this starter. Everything else is automatic.

## 1. Make your copy
Use *Use this template* on GitHub, or copy the folder. Then:
1. `node scripts/rename.mjs --name "My App" --id com.example.myapp --repo you/my-app`. It sets `src/brand.ts`, `package.json`, `index.html`, the Tauri product name and identifier and the Android package. Skip the Tauri parts by ignoring `src-tauri/` if you only want a web app.
2. Replace the example views and data kinds. The full walk-through is [BUILDING.md](BUILDING.md).

## 2. Deploy the web app
Repository *Settings, Pages, Source: GitHub Actions* (or run `scripts/setup-release.sh`, which turns it on). Every push to `main` runs the tests, builds and publishes to `https://<owner>.github.io/<repo>/`.

## 3. Sign-in apps
The starter ships the author's public OAuth client IDs so it works out of the box. For your own copy register your own and set them in `src/brand.ts` or as repository variables `VITE_GH_CLIENT_ID`, `VITE_GH_RELAY`, `VITE_GH_APP_SLUG`. How: [OAUTH-APPS.md](https://github.com/barton-muller/git-as-backend/blob/main/docs/OAUTH-APPS.md). GitLab, Codeberg and pasted access tokens need no relay.

For the Tauri apps, sign-in goes through the system browser and returns to `http://127.0.0.1:<port>/`. Add `http://127.0.0.1` as a callback URL on each provider app, and `http://127.0.0.1`, `tauri://localhost` and `http://tauri.localhost` to the relay's `ALLOWED_ORIGINS`.

## 4. Android and macOS apps (optional)
Run once, from the repo folder:
```
scripts/setup-release.sh
```
It makes an Android signing key (kept in `~/.config/appdev/android-keys/`, one per repo), stores it as the GitHub secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_PASSWORD` and `ANDROID_KEY_ALIAS`, enables Pages and lets Actions open pull requests (for the starter sync). Back up that folder: with a lost key, installed copies can never be updated.

Then a release is a version bump: change `version` in `package.json`, push to `main`. `.github/workflows/release.yml` builds the APK and DMG and attaches them to a GitHub Release `v<version>`. Both files are built by default. An app that ships only one sets the repository variable `RELEASE_PLATFORMS` to `android` or `macos` (`gh variable set RELEASE_PLATFORMS --body android`); the workflow file stays the same in every app. To try it without releasing: `gh workflow run Release` (artifacts only).

Install:
- **Android:** download the APK, or follow the repo in [Obtainium](https://obtainium.imranr.dev).
- **macOS:** the DMG is ad-hoc signed (no Apple developer account). After copying the app to Applications, run `xattr -dr com.apple.quarantine /Applications/<App>.app` once, or right-click, Open.

Settings, About shows two versions: the web content (what the site serves) and the app shell (the installed Tauri app). The web content updates by itself in every install; the shell only when you install a new release.

## Local tests
`npm test` (no network), `npm run test:ui` (Playwright, phone and desktop), `npm run test:host` and `npm run test:ui:host` (against a real git server, see the README), `npm run test:tauri` and `npm run test:android` (build and launch the shells).
