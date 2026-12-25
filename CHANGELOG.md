<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# Change log

[Chinese (中文)](CHANGELOG.zh.md)

**Up to 0.4.0, this is the work of the first author, jtliu0416, under the name DSH Office Live. From 0.5.0 on, it is the work of the fork billchizhang/dsh-office-live, under the name DSH MS Office Editor.** The entries up to 0.4.0 are translations of the [Chinese change log](CHANGELOG.zh.md) by jtliu0416.

## v0.5.0 · 2026-12-25

The first version of the fork. It has source code only and no package. To install it, or to change from an older version, see the [installation guide](docs/INSTALL.md#update-and-remove).

### Changes

- **Review of agent changes in Word, Excel, and PowerPoint:** Changes of the AI go into a working copy first. The panel lists them, and you keep or discard each one. The original file changes only after the last decision. A switch in the panel turns this off. See [Review the changes of the AI](README.md#review-the-changes-of-the-ai).
- **macOS on Apple silicon:** The plugin and the editor build and run on a Mac. A saved file keeps its access rights and its Finder tags.
- **Access rights on Windows:** A saved file keeps its access rights, for example when only you can open it. Version 0.4.0 gives it the rights of its folder. A file that you can only read is not changed.
- **English and Chinese:** The panel, the messages, and the commands follow the language of DSH or of the system. The documents are in both languages.
- **Repair for Word:** Deleted and moved paragraphs and tables can be accepted and rejected again. Version 0.4.0 can save a damaged file in this case. The fault is in GenOffice, and the build repairs it.
- **New public name:** DSH MS Office Editor. The internal name `dsh-office-live` stays, so your settings, older versions, and templates still work.
- **Connection to the desktop app:** When another folder is connected already, `npm run desktop` names it and says how to remove it.

### Versions

| Part | Version |
| --- | --- |
| GenOffice | Commit `2a1735db2d38ed5220acab51a2d4e890f4ff9d65`, the same as in 0.4.0, with the same five patches and the changes that [NOTICE](NOTICE) names |
| DeepSeek Harness | 0.3.0-rc.4, tested on the Mac and on Windows with the real model DeepSeek-V4.1-Flash. 0.3.0-rc.5, tested on Windows with the same model |
| macOS | 27.2.1 on Apple silicon. The saved files were opened in Microsoft Word and Excel 16.118 and PowerPoint 16.115.3 |
| Windows x64 | Windows 11 Home 26H2 (10.0.26300). The saved files were opened in Microsoft 365 16.0.20625 |

What ran is in [Tested versions](README.md#tested-versions).

### Known limits

- A version before 0.5.0 does not know reviews. Finish your open reviews before you go back.
- The tool port of the editor has no password.
- In PowerPoint, you keep or discard a full step of the AI, and not a single element.
- A change that the AI makes with a command or a script is not in the review.

For all limits, see the [README](README.md#known-limits).

## v0.4.0 · 2026-12-18

[Download the offline package for Windows x64](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.4.0/DSH-Office-Live-v0.4.0-win-x64.zip) · [Compare v0.3.1 and v0.4.0](https://github.com/jtliu0416/dsh-office-live/compare/v0.3.1...v0.4.0)

### The start of the plugin in the desktop app is repaired

- When the start entry of the desktop app was missing, the installer said by mistake that it found no desktop profile. This is corrected. In DSH Desktop 0.3.0-rc.4, enabling the plugin again and opening a presentation were checked.
- If a profile still has the name of the desktop app and its basic parts, an installation makes a backup first, and then adds the missing entries of the desktop app and of Office. The other plugins and their order stay, and nothing is registered two times.
- The check now has a different message for each of these: there is no desktop profile, the start entry of the desktop app is missing, and Office is not enabled yet. For a repair, quit DSH completely and run the new installer again.

### New: Word and PowerPoint templates on your computer

- In the right sidebar, import one or more `.docx`, `.dotx`, `.pptx`, or `.potx` files under **Office → New from template**, with at most 32 MB for each file. Fill in fields such as `{{Project name}}` to create and open a copy.
- The new conversation tool `office_template` lists the templates, looks at the fields and the paragraphs that can be replaced, and creates a new document from your request. In an example document with no fields, it can replace normal text by the number of the paragraph.
- New files go only to the current workspace, and the template stays as it is. If a file with the same name exists already, a message asks for another name. You can use the templates in all workspaces. The offline package contains no templates of users. When a model looks at a template, its text can go to the current model service.

### Notes for the update

- **Offline version:** You do not need to remove v0.3.1 first. Save your files, quit DSH completely, unpack the new ZIP, and double-click `install.cmd`. To go back, run `install.cmd` in the folder of the old version again.
- **Source version:** After you update the code, run `npm.cmd ci --ignore-scripts` to install the new packages for templates. Then check and register the plugin as in the [installation guide](docs/INSTALL.md#update-and-remove).
- The editor is still the same fixed GenOffice commit with Electron 43.8.10, so you do not need to update it. A change of the program version does not restore or replace any file of your workspace.

## v0.3.1 · 2026-12-15

[See the release](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.3.1)

- The first offline package for Windows x64 with a finished editor. The installation needs no build on your computer.
- The installer checks each file, tests the editor, and changes between version folders. You can remove a version or go back to an older one.
