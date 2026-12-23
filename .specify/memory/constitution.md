# DSH Office Live Constitution

DSH Office Live is a plugin for the DeepSeek Harness (DSH) desktop app. It opens Word, Excel, and
PowerPoint files in the right sidebar, where the user and the agent of the conversation edit the
same file. The editor is GenOffice, an Electron app that this repository pins, patches, and runs as
a local child process ("the engine").

This repository is a public fork of `jtliu0416/dsh-office-live`. "The owner" is the owner of the
fork. The design authority is the document
[Office panel in the desktop app: design and build plan](https://claude.ai/artifact/HWYzETteiWXyJ9hDqTunDR)
("the plan"). Identifiers such as D-O1 are its decisions, and "step 4" is a step of its build steps.

## Core Principles

### I. The Original File Stays Safe (NON-NEGOTIABLE)

- The engine MUST NOT open or write a file of the workspace. It works on a draft in the data folder
  of the plugin. This includes its own save shortcut and its automatic save.
- The original file changes only through the save function of the host (`Documents.save`) or through
  a version that the user selects. New code MUST use these paths and MUST NOT add another one.
- A write goes ahead only when the file on the disk still has the content that the plugin last read
  or wrote. Otherwise it is a conflict, and the user resolves it. The plugin never merges two
  versions and never selects one for the user.
- The version that a write replaces goes to the history first. A write is atomic: a fault leaves the
  old file or the new file, never a part of one. It keeps the access rights of the original.
- A path from a user or a model MUST go through `inside()`, which resolves links and refuses a
  target outside the workspace. A new file from a copy or a template MUST NOT replace an existing
  file.
- Saves and version changes of one file run one at a time, across all conversations. A late save
  from an old tab MUST NOT reach the file.

**Rationale**: These are the working documents of the user, often with no other copy. A feature that
fails is an annoyance; a lost or mixed document is damage that the user may find weeks later.

### II. The User Decides on Agent Changes

- An agent change goes to the draft, and the panel shows it. The original file waits until the user
  keeps or discards each change. This holds for the conversation tools and for the quick edits.
- While a review is open, no save replaces the original file: not the Save button, the automatic
  save, the save before an agent turn, or a tool call. The one save function of Principle I enforces
  this rule.
- The agent MUST NOT keep, discard, accept, reject, or save in an open review, and it MUST NOT
  change the review switch. The host refuses the call. An instruction in a prompt is not
  enforcement.
- A change that the editor cannot show item by item, such as a sort or a page setup, is kept or
  discarded as one batch, from a copy of the draft from before the batch. The panel MUST tell the
  user about such a change. It MUST NOT pass without a decision.
- What the user typed wins over what the agent wrote. Tracked changes of other persons stay as they
  are. Agent edits in Word are always tracked changes under the author name of the agent.
- An open review and its draft survive a restart of the app.
- The review is on by default. One switch in the panel turns it off, and agent changes then save
  directly, with the old version in the history.

**Rationale**: An agent can be wrong in one cell of a thousand. The user can answer for the document
only when each change is visible and nothing unchecked has replaced the original.

### III. Local Only, and Content Is Data (NON-NEGOTIABLE)

- Each server of the plugin and of the engine listens on the loopback address only, on a random
  port, and refuses a request with a foreign host or origin. The editor page needs a secret that is
  new for each start. A secret MUST NOT appear in a log or an error text.
- The tool port of the engine has no secret. This is an accepted limit for a local installation with
  one user (D-O11), and the README names it.
- The host endpoint accepts only loopback, same-site requests of the panel, and it limits the size
  of each body. Each document belongs to one conversation, and a request from another one is refused.
- The panel and the editor frame check the origin and the source of each message. The panel MUST NOT
  weaken the sandbox of the frame or load a remote page.
- Text from a document, a template, a selection, or a model is data. Own code MUST NOT run it, load
  it as code, or treat it as an instruction. A model reply MUST NOT become a formula through a text
  edit.
- A model reply is checked before it is applied. If it is incomplete, has the wrong count of lines,
  or the selection changed in the meantime, nothing is written.

**Rationale**: The plugin runs a local server that can read and write documents, next to an agent
that reads untrusted text. Any web page or program on the computer could try to use that server.

### IV. Document Content Goes Only to the Chosen Model (NON-NEGOTIABLE)

- The plugin calls a model only through DSH, with the model that the user selected in the
  conversation. It MUST NOT hold an API key, a provider name, or a model id.
- A quick edit sends only the instruction and the selected text. It sends no other part of the file,
  no path, and no conversation. A conversation tool returns only what the agent asked for. The note
  before an agent turn names the open files and holds no content of them.
- Own code MUST NOT send telemetry or call any other address at run time. A new destination needs a
  decision of the owner and a change of the privacy section of the README in the same pull request.
- Drafts, history, templates, and open reviews stay on the computer. The README states where they
  are and that they are not encrypted.
- This repository is public. Real documents, credentials, user paths, client names, and private
  details of an app that embeds the plugin MUST NOT enter a commit, a test, a screenshot, an issue,
  or a pull request. Tests and screenshots use synthetic documents.

**Rationale**: Users open confidential files here. They can judge the risk only when there is one
destination, and it is the one that they selected.

### V. Stay Close to Both Upstreams, With Credit

- A behavior MUST use the first of these options that works: (1) code in the host or the panel,
  (2) a setting or a tool that the engine already has, (3) a change of the engine. The plan of the
  spec justifies option 3 in its Complexity Tracking table.
- The engine is pinned to one GenOffice commit and an ordered list of patches with their hashes in
  `scripts/upstream.json`. An own engine change is a file in this repository. It MUST stop the build
  when the place that it changes is missing or different; it never applies in part.
- A change of the GenOffice commit is a decision of the owner with a spec of its own. It MUST NOT be
  mixed with feature work. The present commit stays for now (D-O6).
- The fork compares itself with each new version of the first author. Work that is useful to the
  author, such as macOS and English (D-O9), stays in separate commits of the pull request of its
  spec, apart from work that is only for the fork (D-O16).
- The Apache-2.0 conditions are part of each change: `LICENSE` stays as it is; the Git history and
  the notices of the author, GenOffice, and KnowWork stay; own lines in `NOTICE` go below them. A
  changed file of the author has one line at its top with the year and the name of the fork. A file
  that cannot hold a comment, such as JSON, is named in `NOTICE`.
- The README names the first project and its author at the top, with a link.

**Rationale**: The fork carries thousands of lines on top of an editor of about 1.2 million. Each
engine edit is a conflict at the next update. The work of others is also the reason that this
project exists, and the licence permits it only with credit.

### VI. A Good Guest in DeepSeek Harness

- The plugin uses the services and slots that DSH offers. It MUST NOT change the installed files of
  DSH or import the internals of another plugin.
- Each registration is undone when the plugin unloads. The engine stops with the host, and no editor
  process stays after DSH quits. The engine shows no window, Dock icon, or keychain question of its
  own.
- Only the install scripts change the DSH profile. They make a backup first, keep every other plugin
  and its order, refuse to replace a plugin with the same name from another path, and give the same
  result when they run again.
- An uninstall or a change of version MUST NOT delete drafts, history, or templates, and it MUST NOT
  change a workspace file.
- A fault of the plugin or the engine shows a clear message in the panel. It MUST NOT stop DSH or
  the conversation.

**Rationale**: The user installed DSH, not this plugin. A plugin that breaks the app, or another
plugin, is removed, whatever it can do.

### VII. Two Platforms, Two Languages

- Windows x64 and macOS on Apple silicon are equal targets. A feature is complete only when it works
  on both. A gap on one platform needs a decision of the owner in the spec.
- All differences between the systems are in one file, `host/platform.js`. Other code MUST NOT test
  for the platform or assume a program name, a path separator, a case rule, or one Unicode form of a
  file name. The build and package scripts for one platform are the exception.
- English is present throughout (D-O12). Each text that a user sees, in the panel, a message, a
  command, or a guide, is in English and in Chinese, and the panel follows the language of DSH. Texts
  for contributors, such as test names, are in English.
- A test fails when a text is missing in one language. One more language is one more dictionary, not a
  change of code.
- Text for the model, such as a tool description, has one version, in English. The agent answers in
  the language of the user.
- A change of the app language MUST NOT change a value, a formula, or a format in a document.

**Rationale**: The fork exists to bring the plugin to the Mac and to English readers without a loss
for the present users on Windows and in Chinese.

### VIII. Evidence Before Claims

- A change of behavior has its tests in the same pull request. A test of a rule MUST fail when the
  rule is broken, and the pull request shows this for each rule of Principles I to IV that it adds
  or changes.
- Each review rule has a test for each file type that has the review. One of them proves that the
  original file has the same bytes while the review is open.
- The unit tests need no editor, no network, and no API key, so that anyone can run them on both
  platforms.
- A change that touches the engine, saving, or the panel is also checked in the real editor. A saved
  file MUST open in Microsoft Office with no repair message.
- A report states the DSH version, the platform, and whether a real model, a mock model, or a direct
  tool call gave the result. A check that did not run is reported as not run.
- A fact about GenOffice or DSH that comes only from reading its code is an assumption until it runs
  on the pinned version.

**Rationale**: The plan comes from code and documents, and the editor did not start for it. Most of
the unit tests use a fake engine, so a green run alone does not prove that a document is safe.

## Platform and Technology Constraints

- **Shape**: `host/` and `client.js` ship as written, as ES modules in plain JavaScript with no
  build step. The panel gets React from DSH. A build step or a framework is a Tier A decision.
- **Dependencies**: The versions are exact. A new runtime dependency needs a present use, a licence
  that is compatible with Apache-2.0, and a line in the plan of the spec that says why own code or a
  part of DSH is not enough.
- **Node.js**: The range in `engines` of `package.json`. CI tests its lowest version and the current
  LTS version.
- **DSH**: Each release names the DSH versions that it was tested on. A new DSH version needs a check
  of the interfaces that the plugin uses before the README names it.
- **File types**: `.docx`, `.xlsx`, and `.pptx`; templates also `.dotx` and `.potx`. Other
  types, such as macro files and the old binary formats, are refused with a clear message.
- **Engine source**: The engine comes from `setup` with the present pins. The plugin never picks up
  another GenOffice installation on its own, and the engine never updates itself.
- **Cloud**: The project has no cloud component. To add one is a Tier A decision.
- **Embedding**: Another app may include this plugin. It keeps its own rules in its own repository.
  What it needs enters here only as a general function that is useful without that app.

### Known Gaps

Version 0.4.0 comes from before this constitution and does not meet these rules yet. Each gap closes
in the step that is named. Until then it is not a violation, but no change may make it larger.

| Rule | Today | Closes in |
| --- | --- | --- |
| VII: macOS, and one file for platform differences | Windows only | Step 2 |
| I: a write keeps the access rights of the original | The new file gets default rights | Step 2 |
| VII: English and Chinese dictionaries, English tool texts | Chinese, in the code | Step 3 |
| II: review of agent changes in Word and Excel | Saved directly, history only | Step 4 |
| II: review of agent changes in PowerPoint | Saved directly, history only | Step 5 |

## Development Workflow and Quality Gates

In this section, "the agent" is the coding agent that works on this repository, not the agent of a
DSH conversation.

### Specs and Pull Requests

1. Work follows `/speckit-specify`, `/speckit-clarify` when a Tier A question is open,
   `/speckit-plan`, `/speckit-tasks`, and `/speckit-implement`. Each of the steps 1 to 6 of the plan
   is one spec, one branch, and one pull request. A correction that changes no tool, no stored data,
   and no rule here needs no spec.
2. Each plan checks Principles I to VIII before the research and again after the design. A deviation
   goes into the Complexity Tracking table with its reason and the simpler option that was rejected.
   A NON-NEGOTIABLE principle permits no deviation without an amendment.
3. A pull request goes to the fork. The agent MUST NOT open one in the repository of the first
   author, merge one, or publish a release without the instruction of the owner.
4. A pull request merges only with a passed CI run on its last commit, and with the results of the Mac
   checks of the same commit in its text. CI runs on GitHub Actions, on Windows only, with no secret
   and no model call. Each check that needs a Mac runs on the Mac of the owner, from a clean copy and
   with the Node.js versions of CI. It MUST NOT run on a runner of GitHub (D-O19).
5. A change updates the documents that it makes wrong, in the same pull request.

### Checks

1. The agent runs each check that it can run, and it does not ask the owner to do it. The owner does
   only what needs a person or a computer that the agent cannot reach, and the agent says why.
2. Before a pull request, run `npm test` and `node --check client.js`. A change of the engine, its
   start, saving, or the panel also needs `npm run check` and a use of the real editor on each
   platform that it affects.
3. A change that touches only documents needs no local test run. A check is not repeated on code that
   has not changed.
4. Independent work runs in parallel. Work that changes the same files, or uses the same engine
   build, does not.

### Release Gates

The fork publishes source code only (D-O10). It publishes no package and no compiled engine, so it
needs no code signature. A release is a Git tag that needs all of these:

- The tests, the licence check, and the engine check pass on the commit of the tag, on each platform.
- From a clean copy of this commit with a test profile: build, install, install again, open and save
  the three file types, go back to an older version, and uninstall.
- The change log names the GenOffice commit and the tested versions of DSH, macOS, and Windows.
- The version is the same in every place that `CLAUDE.md` lists and that the fork uses. A tag never
  moves to another commit; a correction gets a new version.

The scripts of the first author for the Windows offline package stay, with English texts added, but
the fork does not use them. To publish a package is a Tier A decision. It needs an amendment with rules for signatures, checksums, and the
licence texts of all compiled parts.

### Decision Tiers

The agent classifies each open decision before it acts. The highest tier that applies wins.

- **Tier A: the owner decides.** The agent asks and does not act on the point until the owner
  answers. Other work goes on. These are Tier A:
  - the architecture: a new process, server, cloud component, build step, or framework;
  - when the original file changes, or who may decide in a review (Principles I and II);
  - a new destination for data, or a weaker check on a server or a message (Principles III and IV);
  - the GenOffice commit, or an engine change that the plan does not name (Principle V);
  - a change of stored drafts, history, templates, or reviews that a revert cannot undo;
  - support for a platform, or the removal of a function with no replacement;
  - the licence, the public name, a release, a package, and a contribution to another repository;
  - each change of this constitution.
- **Tier B: the agent decides and records it.** This is code design, and what a user or the agent of
  the conversation sees or can do. The decision and its reason go into `specs/<NNN-name>/decisions.md`,
  or into the pull request when there is no spec, and into the next report. The owner may override it.
- **Tier C: the agent decides.** This is everything else, such as names, tests, and local tools.

A Tier A answer gets a D-O number in the plan. It also goes into `decisions.md`, because a contributor
may not be able to open the plan. The questions of `/speckit-clarify` are Tier A only.

## Governance

- **Priority**: This constitution has priority over the other documents of the repository. The order
  in a conflict is: this constitution, the plan, `CLAUDE.md`, then `CONTRIBUTING.md` and `docs/`. A
  decision of the owner that conflicts with a principle needs an amendment in the same change.
- **Amendment**: An amendment is a pull request that changes `.specify/memory/constitution.md`, with a
  Sync Impact Report in its description, the new version, and the approval of the owner. It lists each
  open spec that it affects, and says whether the spec changes or is exempt until its merge.
- **Versions**: MAJOR removes a principle or changes its meaning in an incompatible way. MINOR adds a
  principle, a section, or a material rule. PATCH makes the wording clear or removes a closed gap from
  Known Gaps.
- **Compliance**: Each plan, pull request, and release checks compliance. A violation in merged code is
  corrected, or the owner accepts it as a new line in Known Gaps with the step that closes it.
- **Runtime guidance**: `CLAUDE.md` gives the commands and the architecture. `CONTRIBUTING.md` gives
  the release steps and the steps for a change of the upstream version.

**Version**: 1.1.0 | **Ratified**: 2026-12-23 | **Last Amended**: 2026-12-23
