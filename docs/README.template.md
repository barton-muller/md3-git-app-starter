<!-- README template for an app made from md3-git-app-starter. Replace every {{PLACEHOLDER}}, delete what does not apply, keep it plain. -->
<p align="center"><img src="docs/img/wide.png" alt="{{NAME}}: {{ONE LINE WHAT IT DOES}}" width="100%"></p>

# {{NAME}}

<p>
<a href="https://github.com/{{OWNER}}/{{REPO}}/actions/workflows/deploy.yml"><img alt="Deploy" src="https://github.com/{{OWNER}}/{{REPO}}/actions/workflows/deploy.yml/badge.svg"></a>
<a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
<img alt="Data in your git repo" src="https://img.shields.io/badge/data-your%20git%20repo-orange">
<img alt="Built with Claude" src="https://img.shields.io/badge/built%20with-Claude-blueviolet">
<img alt="AI tokens used" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2F{{OWNER}}%2F{{REPO}}%2Fmain%2F.usage-badge%2Ftokens.json">
<img alt="Estimated energy" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2F{{OWNER}}%2F{{REPO}}%2Fmain%2F.usage-badge%2Fenergy.json">
</p>

{{TWO SENTENCES: what it is, who it is for. Say that the data lives in a git repo the user chooses, with no account and no server.}}

**[Open the app](https://{{OWNER}}.github.io/{{REPO}}/)** &nbsp;·&nbsp; [Install it](#install) &nbsp;·&nbsp; [Your data](#your-data) &nbsp;·&nbsp; [For developers](#for-developers)

<p align="center">
<img src="docs/img/panel-tasks.png" width="32%" alt="{{VIEW 1}}">
<img src="docs/img/panel-items.png" width="32%" alt="{{VIEW 2}}">
<img src="docs/img/panel-dark.png" width="32%" alt="Light or dark">
</p>

## Install
- **Phone or computer:** open the link above and use the browser's *Install app*. It works offline.
- **Android app:** download the APK from [Releases](https://github.com/{{OWNER}}/{{REPO}}/releases/latest), or follow the repo in Obtainium.
- **Mac app:** download the DMG from Releases. First open: `xattr -dr com.apple.quarantine /Applications/{{NAME}}.app`, or right-click, Open.

## Your data
Saved on your device and, if you want, to a private git repo of your choice (folder `{{FOLDER}}/`), through [git-as-backend](https://github.com/barton-muller/git-as-backend). Sign in with GitHub, GitLab or Codeberg, or use an access token. Edits from two devices merge record by record. Every change is a commit. Keep that repo private.

## Features
- {{FEATURE}}
- Themes, light and dark, and contrast levels (Settings, Appearance).
- Offline first. Undo and redo.

## About this project
{{WHO MADE IT AND WHY, IN TWO OR THREE SENTENCES. Say what was written by an AI assistant and how it was checked. The badges come from a log of that work.}} Issues and pull requests are welcome.

## For developers
Made from [md3-git-app-starter](https://github.com/barton-muller/md3-git-app-starter): React, Vite, TypeScript, Material 3 Expressive ([mtrl](https://md3.io)), a static site on GitHub Pages, and an optional [Tauri 2](https://tauri.app) shell for Android and macOS.

```
npm install
npm run dev
npm test
npm run build
```

Setup, releases and signing: [docs/SETUP.md](docs/SETUP.md).

## Licence
[MIT](LICENSE).
