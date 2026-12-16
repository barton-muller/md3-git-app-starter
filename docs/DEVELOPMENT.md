# Development notes

Details behind the README. Setup and releases: [SETUP.md](SETUP.md).

## Data in the repo

Everything goes into `<folder>/` of the repo the user picks: `tasks.json`, `items.json`, `inbox.json` and a `README.md` that explains the format to people and AI agents. Edit the files by hand or with an agent, as long as you bump `updatedAt` and mark deletes with `"deleted": true`.

## Sign-in

The build uses public OAuth client IDs (no secrets) and a relay for the GitHub token exchange, set in `src/brand.ts`. They belong to the author's sign-in apps. For your own copy, register your own and set them in `brand.ts` or as repository variables `VITE_GH_CLIENT_ID`, `VITE_GH_RELAY`, `VITE_GH_APP_SLUG`. How: [OAUTH-APPS.md](https://github.com/barton-muller/git-as-backend/blob/main/docs/OAUTH-APPS.md). GitLab, Codeberg and pasted tokens need no relay. A self-hosted git server must be allowed in the Content Security Policy: set the variable `VITE_CSP_CONNECT="https://git.example.org"`.

## Test and run recipes
Need the shared shell: `cd ~/dev/appdev/env && nix develop`, and `gitea-up` for the host test.
- `npm test`: model and sync against in-memory fakes, no network.
- `npm run test:host`: two-device sync against a real git server (local Gitea; set `HOST_URL`/`HOST_TOKEN` for GitHub or GitLab, it uses a throwaway branch).
- `npm run test:ui`: Playwright on phone and desktop against the production build.

## Optional: desktop and Android with Tauri
Ignore `src-tauri/` for a web-only app. Otherwise set `identifier` (reverse-domain, currently `eu.mullerwager.md3starter`) and `productName` in `src-tauri/tauri.conf.json`, then run `npx tauri android init --ci` again and re-apply `MainActivity.kt` (it lives in `gen/`, which is regenerated; copy the inset code from git history). Then:
- `npm run test:tauri`: desktop smoke test (builds, launches, checks no panic and a WebView process).
- `npm run tauri dev` (desktop), `npm run tauri build`.
- Android (SDK, NDK and emulator come from home-manager): `npm run tauri android build -- --debug --apk --target aarch64`, install with `adb install -r`. An emulator named `appdev-pixel` exists: `emulator -avd appdev-pixel`. A headless emulator is slow on first boot (System UI may ask to wait).
- Android insets are handled natively in `MainActivity.kt`, not in CSS.

## Sign in through the system browser (Tauri)
Inside the Tauri window `src/auth.ts` opens the sign-in page in the default browser and catches the redirect on a loopback address (`http://127.0.0.1:<port>/`, RFC 8252), then finishes the sign-in and reloads. Needs git-as-backend with the browser sign-in options, plus, once per provider:
- list `http://127.0.0.1` as a callback URL on the GitHub App, and on the GitLab and Codeberg apps (GitLab may need the exact port);
- add `http://127.0.0.1` and `tauri://localhost` (and `http://tauri.localhost` for Windows and Android) to the relay's `ALLOWED_ORIGINS`.
Until then use an access token. The web build is unaffected.

## Limits

- Data is a few JSON files, not for uploads or heavy writes.
- Files in the repo are not encrypted. Use a private repo.
- Reads can lag a few seconds behind a write on GitHub.
- mtrl is pre-1.0. Pin its version (done in `package.json`) and read its changelog before upgrading.

## Usage badge
`tools/usage-tracker/` reads your local Claude Code transcripts (stdlib Python, run with `uv`). The project name is the folder name, so rename `name` in `package.json` to match your repo folder.

```sh
npm run usage     # tokens, cost and footprint estimate for this project
npm run badge     # writes .usage-badge/{tokens,cost,energy}.json; commit them
npm run hook      # once per clone: git pre-commit hook refreshes the badge on every commit
```
Badge for the README (replace user and repo):
`![Claude tokens](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/USER/REPO/main/.usage-badge/tokens.json)`
