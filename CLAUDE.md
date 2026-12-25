# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

DSH MS Office Editor, a fork of DSH Office Live: a plugin for the DeepSeek Harness (DSH) desktop app that opens Word, Excel and PowerPoint files in the right sidebar, where the user and the conversation's AI edit the same file. The editor is GenOffice, an Electron app this repo pins, patches and runs as a local child process. Everything a user sees (panel, messages, commands, guides) is in English and in Chinese. Test names, comments, `CLAUDE.md` and `specs/` are in English.

## Commands

```sh
npm ci --ignore-scripts                                   # the only deps are fflate and @xmldom/xmldom
npm test                                                  # node --test test/*.test.js
node --test test/polish.test.js                           # one file
node --test --test-name-pattern='An empty selection' test/polish.test.js  # one test, by name
node --check client.js                                    # syntax only; there is no linter
npm run check:licence                                     # licence, NOTICE, and the line in each changed file; needs the Git history
```

There is no build step for the plugin itself: `host/` and `client.js` ship as written. Unit tests use a fake runtime and model, so they need no editor or API key and also run on macOS. No check runs on GitHub, and this repository has no workflow. Run the last three commands above on the maintainer's own computers, a Mac with Apple silicon and a Windows x64 PC, with Node 22.19.0 and 24.x (`engines` requires `^22.19.0 || >=24.0.0`), from a clean clone of the commit, and put the results in the pull request.

The real editor runs on Windows x64 (use `npm.cmd` in PowerShell) and on Macs with Apple silicon, not on Intel Macs. The commands are the same, except `package:win`:

```sh
npm run setup                      # fetch pinned GenOffice into .local/gen, patch, build (Git and Rust; also VS 2022 C++ tools on Windows, Xcode Command Line Tools on macOS)
npm run setup -- --prepare-only    # fetch and patch only
npm run check                      # report DSH profile state, start the editor and probe its MCP tools
npm run check:review               # the review of agent changes in the real editor, with made-up files
npm run check:word                 # delete and move blocks in made-up Word files, with the source in .local/gen
npm run desktop                    # register this checkout in the DSH desktop profile (quit DSH first)
npm run remove:desktop
npm run package:win                # Windows only: build the offline ZIP and .sha256 into dist/
```

## Architecture

### Three processes

1. **`client.js`** runs in the DSH renderer. It is hand-written for `window.__ModuleLoader__.load`, gets React from the host via `require('react')`, and uses `createElement` (`h`), not JSX. It embeds the editor in an iframe.
2. **`host/`** runs in the DSH host as a plugin (`name`, `inject`, `apply(ctx)` in `host/index.js`). Registrations are wrapped in `ctx.effect` so they are undone on unload.
3. **GenOffice** is spawned by `host/runtime.js` on random loopback ports: one serves the editor UI, the other an MCP endpoint that `Runtime.call` uses for every read, edit and save.

The client reaches the host through a single endpoint, `POST /dsh-office-live/api`, dispatched on `action`. It accepts only loopback, same-site requests with `X-Office-Client: dsh`. Bodies are capped at 32 KB, except template uploads, which send raw bytes with an `x-office-template` header. `api(ctx, store)` is exported so tests can call it with a `Request`.

### Differences between systems (`host/platform.js`)

Every difference between Windows and macOS is in this one file: program paths, build tools, link type, access rights after a save, private data folder, file names in both Unicode forms. `test/platform.test.js` fails when another file in `host/` or `scripts/` asks for the platform, except the Windows package scripts.

### Texts and languages (`host/texts.js`)

- Panel texts are in `client.js` in the block `texts`, one part for each language, registered with the DSH service `locale`. Texts of the host part and of the commands are in `host/texts/<language>.js`, and the title and description for the plugin list in `locale/<language>.json`. A new language needs only new texts.
- The host part throws `new Fault(key, values)`. Its `message` is English, for the agent and for logs. `api` turns it into the language of the request with `explain` (header `X-Office-Language`, English when it is missing or unknown).
- Commands use `language` from `scripts/language.mjs`: the first of `DSH_OFFICE_LANG`, `LC_ALL`, `LC_MESSAGES`, `LANG` and the language that Node.js reports; Chinese for Chinese, English for everything else. `explainFaults()` prints a `Fault` as one sentence and every other error with its stack.
- The editor starts with `GENOFFICE_LANG`. For a file that opens later in another language, `Runtime` sends `home:set-language`; a file that is already open keeps its menus until it opens again.
- Texts for the model have one English version. `host/tools.js` and `host/strategy.js` are still in Chinese: they change after a run with a real model (T021 to T023 of spec 003).
- `test/texts.test.js` fails when a key or a value is missing in one language, when a key has no text or no use, and when Chinese text is outside its places. Example content in a test can be Chinese, a test name or a comment cannot.

### Documents, drafts and saving (`host/files.js`, `host/history.js`)

GenOffice never opens the workspace file. `Documents.open` copies it to a draft under the data directory, and the editor, including its own Ctrl+S and autosave, writes only the draft. The original changes only through `Documents.save` or a `restore`:

- `doc.base` is the hash of the original as last read or written. A write goes ahead only if the disk still matches it; otherwise it is a conflict for the user to resolve (`copy`, `keep`, `reload`). Nothing is merged.
- The version being replaced goes to `History` first (20 per session and file).
- `exclusive(doc.file, …)` serialises saves and version switches per file across sessions. `doc.editing` and `doc.polishing` block overlapping AI edits.
- Switching versions sets `doc.reopen`, which retires that document ID so a late autosave from the old tab cannot overwrite the file. The client sees `reopen` when polling `status` and opens the file again under a new ID.

Documents belong to a session: look them up with `store.get(session, id)` or `resolveTarget`. Any path from a user or model must go through `inside(cwd, path)`, which resolves symlinks and rejects anything outside the workspace.

### Review of agent changes (`host/review.js`)

An agent change stays in the draft until the user decides. `doc.review` is the open review; `Reviews` writes it to `reviews/<key>/review.json` together with a copy of the draft. The full rules are in `specs/004-word-excel-review/` and, for PowerPoint, in `specs/005-powerpoint-review/`.

- While a review is open, `Documents.write` saves only the draft. After the last decision, `finish` archives the original and saves the result, or writes nothing when all is discarded and the user made no edit. Each path that can write the original has a test in `test/review.test.js`; the table at its top names them. A new path needs one too.
- `review.change` wraps each agent call: it makes a copy, runs the call, and asks the editor for the changes. A single change has an old value (Excel) or a tracked change (Word). Everything else, and every unknown kind, is one batch that goes back with the copy.
- The editor part is `scripts/dsh-review-docs.ts` and `scripts/dsh-review-sheets.tsx`, reached with the tool `dsh_review`. The agent cannot call it: `host/tools.js` refuses it, and also accept, reject, and save in an open review.
- In PowerPoint, each agent call is one batch. The editor names no changes, so the host compares the file from before and after the call: `host/deck.js` finds the changed slides and elements and puts single slides back, and `host/slides.js` decides which batches belong together. `scripts/dsh-review-slides.tsx` only draws the frames, with messages from the panel and no tool.
- `review.json` names the draft that belongs to it, and only this pair counts after a stop. Excel takes the draft from the crash copy of the editor, because a normal save loads the workbook again while the user types.
- The switch is in `settings.json`, on by default. With the switch off, `store.edit` saves directly as in version 0.4.0.

### Three ways the AI edits

- **Conversation tools** (`host/tools.js`): `office_edit` wraps the change in `store.edit`, which saves pending manual edits, applies, then saves or hands the change to the review. Word edits are forced to `track: true, author: 'DSH (AI)'`. `host/strategy.js` registers the `office-live` skill and an `agent/pre-step` hook that, on the first step of a turn, saves dirty open files and tells the model which files are open or blocked.
- **Excel and PPT quick edit** (`host/quick.js`): reads the selection, skips numbers and formulas, calls the model, then re-reads and aborts if the selection or file changed meanwhile.
- **Word quick edit**: the iframe captures the selection, the host only rewrites the text (`host/polish.js`), and the client posts the result back as `dsh:polish` for the iframe to apply as tracked changes. The iframe side is `scripts/dsh-selection.ts`, which is compiled into GenOffice, so changing it requires `npm run setup`.

`canPolish` and `quickText` in `client.js` decide with the word lists in `words`, one block for each language, whether a toolbar request is a quick edit; anything else becomes a conversation prompt. A request is checked against all languages, and a stop word in any of them wins. Quick edits make one direct call to the session's current model with only the instruction and selected text, and reject a reply whose line count differs.

### Templates (`host/templates.js`)

Templates are edited as OOXML directly, without the editor. `{{field}}` placeholders may span several runs. Ordinary paragraphs are addressed by IDs such as `slide1.2`, which are valid only with the `version` hash returned by `inspect`. Output never overwrites an existing file.

### Engine pinning and installation (`scripts/`)

- `upstream.json` pins the GenOffice commit and an ordered patch list with Git blob IDs and SHA-256 hashes. `desktop-engine.mjs` then makes string-anchored edits to GenOffice source and throws if the anchors are missing, so expect to revisit it when changing the pin. Its last step applies `word-blocks.patch`, the repair of tracked deletions and moves in Word, and copies `dsh-block-marks.ts` into the source. Run `npm run check:word` after a change of either. `setup` refuses to reuse a `.local/gen` built from different pins.
- `engineRoot` picks the engine: `runtime/` if `release.json` exists (offline release), then `DSH_OFFICE_RUNTIME`, then `.local/gen`.
- `desktop.mjs` edits `$DSH_HOME/profiles/desktop/package.json` (after a backup) and links the plugin into that profile's `node_modules`. It must preserve other plugins and their order, and refuses to replace a same-named plugin from another path. It names the other folder and how to remove it.
- `offline.mjs` is the installer inside the release ZIP. It runs on the bundled Electron, verifies each file against `release.json`, and installs side-by-side versions under `%LOCALAPPDATA%\DSH-Office-Live\versions`.

Drafts, open reviews (`reviews/`), history, templates and `settings.json` live in `$DSH_HOME/data/dsh-office-live` (`DSH_HOME` defaults to `~/.dsh`).

## Project rules

- When bumping the version, also update `clientInfo` in `host/runtime.js`, `docs/INSTALL.md`, `README.md` and `CHANGELOG.md`, and the Chinese file next to each document, not just `package.json` and the lockfile. `test/release.test.js` names a place that is missing. `docs/OFFLINE.txt` and `docs/OFFLINE.zh.txt` are about the package of the first author and keep version 0.4.0. Never move or delete a version tag; a correction gets the next version.
- The public name is "DSH MS Office Editor", with "based on DSH Office Live". The internal name `dsh-office-live` never changes, because settings, older versions and templates find their place through it.
- Each document for users and contributors has an English file and a Chinese file with `.zh.` in its name. Change both, with the same facts. The Chinese text is the work of the first author; the English file says at its top that it is a translation.
- Keep `.local/`, editor source and binaries, and real documents out of the repo. Use synthetic documents for tests and screenshots.
- For changes to the desktop integration, state the DSH version and platform tested, and whether results came from a real model, a mock model or direct tool calls.
- `CONTRIBUTING.md` has the full release checklist and the steps for changing the upstream version.
