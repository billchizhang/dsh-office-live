# Quickstart: Check the Source Release

Do this round on each system, with made-up documents. Write down the versions of the system, DeepSeek Harness, and Node.js.

## 1. The state before

| System | Start |
| --- | --- |
| Windows x64 | Version 0.4.0, commit `2f11366` |
| macOS | The merge commit of spec 003 |

Build it in its own folder and connect it. Save three files a few times, so that there are older versions, and import one
template. Note the list of files in the data folder.

## 2. To version 0.5.0

Follow only `docs/INSTALL.md`. In short:

```sh
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
cd dsh-office-live-0.5.0
npm ci --ignore-scripts
npm run setup
# Quit DeepSeek Harness. Remove the connection in the old folder, then connect the new one:
npm run desktop
```

Before the tag exists, use the pushed branch in place of `v0.5.0`. Expected: the panel shows the new name. All older versions and the template are there (SC-001). Open, edit, save, and review
one file of each type, and go back to an older version. Leave one review open.

## 3. Back

Quit, run `npm run remove:desktop` in the new folder and `npm run desktop` in the old one. Expected: the old version runs, and
all older versions and the template are there (SC-001). Go to 0.5.0 again: the open review is there.

## 4. The plugin of the first author is there

Connect the fork while another folder is connected. Expected: a message names the other folder and how to remove it. Nothing
changed.

## 5. Removal

`npm run remove:desktop`. Other plugins and all documents stay. SC-002 is met when parts 2 to 5 pass on both systems from a
clean copy.

## 6. The repository

```sh
npm test
npm run check:licence
```

The licence check has zero findings (SC-003). Then the owner reads the page of the fork and finds from
its text alone what it is, how to get it, and who wrote the base (SC-004).

## Who does what

The agent does all parts on the Mac except the look at the page. Before the pull request opens, it
does the round on the Windows x64 computer of the owner, through a session that the owner starts there (D-O15, D-O22). The
owner reads the README and sets the mark.
