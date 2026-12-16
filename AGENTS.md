# AGENTS.md

`CLAUDE.md` is a symlink to this file.

Starter for small, local-first web apps that sync to the user's own git repo. React 19, TypeScript, Vite, [mtrl](https://md3.io) (Material 3 Expressive), [git-as-backend](https://github.com/barton-muller/git-as-backend).

## Commands
- `npm run dev`, `npm run build` (runs `tsc --noEmit`), `npm test` (model and sync checks, Node, no browser).
- Verify UI with headless Playwright against `vite preview`: block the service worker, check phone (412 px) and desktop (1280 px).

## Rules
- All data changes go through `put` and `remove` from `useStore()` (`src/store.tsx`). They bump `updatedAt`. Deletes are tombstones (`deleted: true`), never removals. Sample records carry `sample: true` and are never synced.
- Keep `src/model.ts` and `src/syncCore.ts` free of React and browser APIs, with `.ts` import suffixes, so `npm test` runs them in Node.
- mtrl components: register with `define*()` and import the component's stylesheet in `src/main.tsx`. Colours and shapes come from `--mtrl-sys-*` tokens. No hard-coded hex in components.
- Icons are inline SVG from Material Symbols through `src/icons.ts`. No emojis, no icon fonts.
- Plan and repo data are untrusted. Render with React text, never `dangerouslySetInnerHTML` with repo data (the only uses render bundled icon SVGs). The build adds a Content Security Policy: a new external host must be added to `connect-src` or `img-src` in `vite.config.ts`.
- Never put secrets in the repo. The OAuth client IDs in `src/brand.ts` are public.
- Writing style for docs and UI text: short plain sentences, no hype words, no emojis.

## Managed files (apps made from this starter)
`starter.json` lists the files an app takes over from the starter (`scripts/sync-starter.mjs`, weekly pull request). In an app, do not edit them: change the starter and release it. Files the app owns: `src/brand.ts`, `src/model.ts`, `src/sample.ts`, `src/store.tsx`, `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/icons.ts`, `src/views/*.tsx`, `src-tauri/` (apart from the managed Android files), `public/`, `README.md`, the model tests. Shared styles live in `src/shell.css`, app styles in `src/styles.css`. Spec: `docs/REQUIREMENTS.md` (run `npm run check:starter`). Docs: `docs/BUILDING.md`, `docs/ARCHITECTURE.md`, `docs/UPDATING.md`.

## Layout
- `src/AppShell.tsx`: top bar, bottom bar, rail, pill. `src/Dialog.tsx`: wrapper for `<m-dialog>`.
- `src/views/`: Tasks, Items, Inbox, Settings (+ `connect/`: the sync steps, drawn over the headless `createConnectModel` from git-as-backend).
- `src/sync.ts`, `src/syncCore.ts`: connect, store creation, three-way merge with `syncFiles`.
- `src/sample.ts`: first-run test data.

## Deploy
Push to `main`: `.github/workflows/deploy.yml` builds and publishes to GitHub Pages (source must be set to GitHub Actions once in the repo settings).
