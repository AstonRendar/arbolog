<p align="center">
  <img src="public/arbolog.svg" alt="Arbolog logo" width="160">
</p>

# Arbolog

**Markdown notes that live in a Git repository.** · [Website](https://astonrendar.github.io/arbolog/) · [Documentation](https://astonrendar.github.io/arbolog-docs/)

Arbolog is a notes app in the spirit of Obsidian: a folder of Markdown files, linked
together with `[[wikilinks]]`. The difference is where your notes live and how they
travel between devices: every vault is a Git repository, usually on GitHub, and Arbolog
commits, pulls and pushes for you. You get full version history and sync across devices
without needing to know Git — and without a proprietary sync service.

> **Status: early preview.** Arbolog works end to end on macOS, Linux and Android (vaults,
> editor, links, search, history, sync, sign in with GitHub, properties and Bases). Windows builds are
> available but less tested; iOS is on the way.

## Why Arbolog

- **Git is the core, not a plugin.** Changes are saved automatically and synchronised
  in the background. Every note has its own history, and any earlier version can be
  viewed or restored.
- **Nothing is ever lost.** If two devices edit the same note, Arbolog keeps both versions:
  yours stays in place and the other one is saved next to it as
  `Note (conflict 2026-11-21 2245).md`. No `<<<<<<<` markers, no rewritten history, no
  force pushes.
- **Compatible with Obsidian.** Same file format and link syntax (`[[Note]]`,
  `[[Note|alias]]`, `[[Note#Heading]]`, `![[image.png]]`). A vault opens in both apps.
- **Your storage, your rules.** Any Git host reachable over HTTPS works. On GitHub, sign in
  with the Arbolog Notes Sync app and choose exactly which repositories Arbolog may reach; its
  tokens expire and are renewed for you. Any other host takes a token, kept in the operating
  system's credential store.
- **Multilingual.** English, Spanish, Simplified Chinese and Catalan.

## Documentation

The [user documentation](https://astonrendar.github.io/arbolog-docs/) explains everything Arbolog
does and how to use it: vaults, sync and conflicts, the editor, links, properties, Bases,
canvas, search, settings and more. It is itself an Arbolog vault, kept in
[AstonRendar/arbolog-docs](https://github.com/AstonRendar/arbolog-docs).

## Install

Download the installer for your system from the
[latest release](https://github.com/AstonRendar/arbolog/releases/latest).

| System | File | How to install |
|---|---|---|
| macOS (Apple silicon and Intel) | `Arbolog_<version>_universal.dmg` | Open the `.dmg` and drag Arbolog to Applications. The app is not signed yet: the first time, run `xattr -cr /Applications/Arbolog.app` in Terminal, then open it. |
| Ubuntu / Debian | `Arbolog_<version>_amd64.deb` | `sudo apt install ./Arbolog_<version>_amd64.deb` |
| Fedora / openSUSE | `Arbolog-<version>-1.x86_64.rpm` | `sudo dnf install ./Arbolog-*.rpm` (or `zypper install`) |
| Other Linux | `Arbolog_<version>_amd64.AppImage` | `chmod +x Arbolog_*.AppImage` and run it. |
| Windows | `Arbolog_<version>_x64_en-US.msi` or `Arbolog_<version>_x64-setup.exe` | Run the installer. SmartScreen may warn that the publisher is unknown: choose *More info → Run anyway*. |
| Android (arm64) | `Arbolog_<version>_android_arm64.apk` | Open the `.apk` on the phone and allow installing from that source. |

Desktop installers are not signed yet, which is why each system asks for confirmation the
first time. On Android, versions up to 0.9.0 cannot be updated: synchronise your vaults,
uninstall Arbolog and install the new version. Later versions install over each other.

## Platforms

One codebase, built with [Tauri 2](https://tauri.app). Development priority:

1. macOS desktop
2. Ubuntu desktop
3. Android
4. Windows
5. iOS

## Signing in with GitHub

In Settings, or when cloning, choose **Sign in with GitHub**. Arbolog shows a short code: open
GitHub, enter it and authorise *Arbolog Notes Sync*. Then pick which repositories Arbolog may use
(**Choose repositories on GitHub**); only those appear when cloning, and Arbolog can reach no
other. You can change the selection or revoke access at any time from GitHub's settings.

## Saving a vault to GitHub

Open any folder of notes, such as an Obsidian vault, and press **Save to GitHub** at the bottom of
the sidebar. Choose a name and whether it is private (it is unless you change it): Arbolog creates
the repository in your account, uploads the notes and keeps them in sync from then on. Creating a
vault offers the same. The first time, GitHub may ask you to let *Arbolog Notes Sync* create
repositories.

## How synchronisation works

Each sync runs these steps, automatically every few minutes or on demand:

1. Save and commit local changes, with a description such as `Update Home, Glossary and 3 more`.
2. Fetch the remote branch.
3. Fast-forward, or merge when both sides changed. Conflicts are resolved by keeping
   both versions as described above.
4. Push. If another device pushed in the meantime, repeat from step 2.

In Settings, **Upload changes** can be set to *When I press the button*: Arbolog then asks *What have
you done?* and uses your answer as the description. Changes from your other devices still arrive on
their own while you have nothing pending.

A vault without a remote is still versioned locally and can be connected to one later.

## Roadmap

| Phase | Scope | State |
|---|---|---|
| 0 | Foundations: architecture, CI, synchronisation core | Done |
| 1 | MVP on macOS: vault, editor, links, search, backlinks, history, sync | Done |
| 2 | Ubuntu, link updates on rename | Done |
| 3 | Android | Done |
| 4 | Properties and Bases | Done |
| 5 | Editor: live preview, callouts, embeds, math, diagrams, footnotes | Done |
| 6 | Knowledge views: graph, canvas, tags, outline, bookmarks, search operators | Done |
| 7 | Workflow: tabs and panes, command palette, templates, daily notes, workspaces | Done |
| 8 | Sign in with GitHub (per-repository access, expiring tokens) | Done |
| 9 | Windows | In progress: installers are built and tested in CI |
| 10 | iOS | Planned |

The goal of phases 4–7 is parity with Obsidian's built-in features. Community plugins,
Obsidian Publish and Obsidian Sync are out of scope. Each feature is tracked as an issue
in its phase milestone.

## Building from source

Requirements: Node 20+, Rust stable ([rustup](https://rustup.rs)), and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) for your platform.

```bash
git clone https://github.com/AstonRendar/arbolog.git
cd arbolog
make install   # frontend dependencies
make dev       # run the desktop app
```

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Cmd/Ctrl+O` | Open a note by name |
| `Cmd/Ctrl+Shift+F` | Search all notes |
| `Cmd/Ctrl+S` | Synchronise now |
| `Cmd/Ctrl+click` on a `[[link]]` | Follow the link (creates the note if missing) |

## Switching vaults

Tap or click the vault name at the top of the sidebar (or run *My vaults* from the command
palette) to see every vault you have opened on this device and where each one is saved, and
switch to another without leaving your work: pending edits are saved first. You can take a vault
off the list; on desktop its files are not deleted. *Add a vault…* goes back to the welcome
screen to open, create or clone one. The welcome screen shows the five you used last.

## Links into Arbolog

Other apps can open Arbolog with `arbolog://` links, like Obsidian's `obsidian://` ones:

- `arbolog://open?vault=Notes&file=Projects/Plan` opens the note *Plan* of the vault in the
  folder *Notes* (one Arbolog has opened before); `path=/full/path/to/vault` names it by path.
- `arbolog://search?vault=Notes&query=tag:%23todo` searches it.

## Development

| Command | What it does |
|---|---|
| `make dev` | Runs the app with hot reload |
| `make test` | Unit and functional tests (Rust and frontend) |
| `make lint` | Formatting, Clippy, ESLint, type checks |
| `make coverage` | Coverage with enforced thresholds |
| `make check` | Lint and coverage thresholds, running every test once, as CI does |

The project follows **Domain-Driven Design** and **test-driven development**: the Rust
core is split into bounded contexts (`notes`, `sync`, `preferences`), each with
`domain`, `application` and `infrastructure` layers, and every flow is specified with
unit tests and Gherkin features. Architecture, conventions and workflow are documented
in [AGENTS.md](AGENTS.md) — read it before contributing.

## Licence

[GPL-3.0](LICENSE).
