<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# Change log

[Chinese (中文)](CHANGELOG.zh.md)

*This page is a translation of the [Chinese change log](CHANGELOG.zh.md) by jtliu0416. Both versions below are releases of jtliu0416. The fork has no release of its own yet.*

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
