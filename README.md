<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# DSH Office Live

**[Based on DSH Office Live by jtliu0416](https://github.com/jtliu0416/dsh-office-live)**

**English** · [Chinese (中文)](README.zh.md)

> **This is a fork.** Today it has the same functions as DSH Office Live 0.4.0, and it adds an English panel and support for Macs with Apple silicon. Planned and not available yet: a review of each change of the AI before it reaches your file. The fork has source code only and publishes no installation package.

*This page is a translation of the [Chinese README](README.zh.md) by jtliu0416, brought up to date by the fork.*

Open Word, Excel, and PowerPoint files in the right sidebar of the [DeepSeek Harness](https://deepseek.com/harness) (DSH) desktop app. You can edit a file by hand, or let the AI in the conversation on the left change the same file. In Word, changes of the AI have the author name `DSH (AI)`, so that you can accept or reject each one under **Review**.

**Windows x64** · **macOS (Apple silicon, from source only)** · **English and Chinese** · **DSH Desktop 0.3.0-rc.4** · **Plugin v0.4.0** · [Apache-2.0](LICENSE)

**[Download the v0.4.0 offline package for Windows x64](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.4.0/DSH-Office-Live-v0.4.0-win-x64.zip)** · [Checksum file](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.4.0/DSH-Office-Live-v0.4.0-win-x64.zip.sha256)

The first author, jtliu0416, released this offline package and its checksum. They are not a release of this fork. The panel in the package is in Chinese only, and the package does not run on a Mac.

[Installation and problems](docs/INSTALL.md) · [Change log](CHANGELOG.md) · [Development and tests](CONTRIBUTING.md) · [Report a problem with the v0.4.0 package of the first author](https://github.com/jtliu0416/dsh-office-live/issues)

That page for problems is only for the v0.4.0 package of the first author. Do not report a problem of this fork there.

## New in v0.4.0

| Change | How to use it |
| --- | --- |
| The start in the desktop app is repaired | Sometimes the plugin is installed, but the start entry of the desktop app or of Office is missing in the profile. The installer now makes a backup and adds the missing entry. The other plugins stay on or off as they were, in the same order |
| Templates on your computer | Import one or more Word and PowerPoint templates under **Office → New from template**. Fill in the fields to create and open a copy |
| Templates in a conversation | Name a template in the conversation on the left and say what you need. DSH can list the templates, look at the fields, replace example text, and create a new file |

**Update from the v0.3.1 offline version:** Save your work and quit DSH completely. Unpack the new ZIP, double-click `install.cmd`, and open DSH again. You do not need to remove the old version first. The same steps also help when the switch of the plugin turned itself off again and again. If you installed from source, follow [Update and remove](docs/INSTALL.md#update-and-remove).

![On the left, a request to rewrite a text. On the right, Word with a tracked change of the AI and text that was typed by hand](docs/images/coediting.png)

*The picture shows the Chinese version, with an example document and a mock model. It shows how the plugin really handles tracked changes.*

## What you can do

| File | With a selection in the right sidebar | In the conversation on the left |
| --- | --- | --- |
| Word `.docx` | Polish, shorten, or rewrite normal body text, with tracked changes | Change a paragraph that you name, look at tracked changes, work with comments |
| Excel `.xlsx` | Translate or clean up the text in a range. Numbers and formulas are skipped | Read cells, change formulas, update much data at once |
| PowerPoint `.pptx` | Rewrite a title or several selected text boxes | Change content and layout on a slide that you name |

A quick edit of a selection uses the **Ask AI** button of the editor. A simple request about text goes directly to the model that you use in DSH, so you need no other API key. In Excel and PowerPoint, your computer can remove spaces at the start and the end and change text to upper or lower case with no model. If the request needs the earlier conversation, the whole document, or another file, use the conversation on the left.

## Languages

The panel in the right sidebar and its messages are in English and in Simplified Chinese. They follow the language setting of DeepSeek Harness. For every other language, they are in English. The menus of the editor use the same language.

- You can change the language while a file is open. The panel changes at once. The menus of the editor change when you open the file the next time. Edits that are not saved yet stay.
- The commands in a terminal use the language of your system. If it is not Chinese, they are in English.
- The English panel was checked with the real editor in a test page. It was not checked in DeepSeek Harness itself yet.

## Offline installation on Windows

This section is about the v0.4.0 offline package, which is a release of the first author, jtliu0416. This fork has no package of its own.

[See the GitHub release and all notes about the update](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.4.0)

The package contains the finished GenOffice editor, its part for spreadsheets, and Electron. You do not need Git, Node.js, Rust, or Visual Studio.

1. Install the [DeepSeek Harness desktop app](https://deepseek.com/harness) and start it at least one time. Save your work and quit DSH completely from the application menu.
2. Download the ZIP above and unpack all of it into a local folder with a short path. Double-click **`install.cmd`** and wait until the check and the installation are finished.
3. Open DSH. In a local conversation, click **Office**, or click **+ → Office** in the right sidebar.

The **Source code** archives that GitHub makes contain only source code. For the offline version, download the file with a name that ends in **`win-x64.zip`**. The package has no Windows code signature, so compare its SHA-256 checksum before you install it.

Each version contains its own fixed editor. A new version of GenOffice does not change your installation. To update, install the new package. The old version stays on your computer. To go back, quit DSH and run `install.cmd` in the folder of the old version again. For more, see [Offline installation](docs/INSTALL.md#offline-installation).

## What you need to build from source

You need these tools only for development, or to build the plugin yourself. If you already have a source build of the editor with the changes for DSH, see [Use a finished build of the editor](docs/INSTALL.md#use-a-finished-build-of-the-editor).

| Part | What you need |
| --- | --- |
| System | Windows x64, with a short folder path in English letters where you can write. Or a Mac with Apple silicon (tested on macOS 27.2.1). Intel Macs are not supported |
| DeepSeek Harness | For this version, the start and the opening of documents were checked in [Desktop 0.3.0-rc.4](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4). v0.3.1 was checked in rc.2. The lowest version that works is not known |
| Node.js and npm | Node.js 24 LTS and npm 11 are recommended. The plugin supports Node.js 22 from 22.19, and 24 or later. The build needs npm 10 or later |
| Build tools for Windows | Git, Rust stable with MSVC, and Visual Studio 2022 Build Tools with "Desktop development with C++" and the Windows SDK |

**Mac:** There is no package. Follow [Install from source on a Mac](docs/INSTALL.md#install-from-source-on-a-mac). You need Node.js 24, the Command Line Tools of Xcode, and Rust. The first build takes about 5 minutes.

**Windows:** Start the DSH desktop app one time, save your work, and quit it completely from the application menu. Then run these commands in PowerShell. The first build downloads other packages and needs several GB of disk space.

```powershell
git clone https://github.com/billchizhang/dsh-office-live.git
Set-Location dsh-office-live
npm.cmd ci --ignore-scripts
npm.cmd run setup
npm.cmd run check
npm.cmd run desktop
```

Run the next command only when the one before it was successful. DSH loads the plugin through a link to this folder. So keep the project folder and its subfolder `.local/gen` after the installation.

## First use

1. Put a copy of a `.docx` file for tests into the workspace, and open it from the file list under **Office**.
2. Select a paragraph and click **Ask AI → Polish this passage → Send now**. Then look at the save status at the top of the right sidebar, and look at the changes under **Review**.
3. You can also write in the conversation on the left: "Use the Office tools to shorten the third paragraph of the report in the right sidebar to two sentences. Keep the numbers and the tracked changes." Before the AI starts, the plugin tries to save the files that are open in this conversation.
4. Click **Versions** to see the earlier content. **Restore** first keeps the current version, and then opens the file again.

![The version list of an example Excel file, with the button to restore a version, and a cell with a number that was not changed](docs/images/history.png)

*The picture shows the Chinese version.*

## Use templates

In the right sidebar, open **Office → New from template → Import templates** and select one or more `.docx`, `.dotx`, `.pptx`, or `.potx` files. A file can have at most 32 MB. Use templates that you trust, with no password and no macros. The templates stay on your computer, and you can use them in all workspaces. They are in the data folder of DSH under `data/dsh-office-live/templates` and never become a part of the plugin. To remove a template, move its file out of this folder.

Select a template, enter a name for the new file and the fields that you want to fill, and click **Create and open**. The new file goes to the current folder of the workspace. If a file with this name exists already, the panel asks for another name. A template can have marks such as `{{Project name}}` and `{{Date}}`. If you leave a field empty, its mark stays. If a template has no fields, the copy has all of its example text and everything else in it. So check comments, notes, and hidden pages before you share the file with others.

For example, import your own `Weekly report.pptx`, and then write in the conversation on the left: "Use the weekly report template and create this week's report from these meeting notes. Leave missing information empty for now." DSH can use the tool `office_template` to look at the fields and to create the copy. When the conversation looks at a template, its name and its text can go to the current model service. Select a model that the rules of your organization permit.

![A form with a name for the new file, a title, and a subject for an example Word template](docs/images/template-form.png)

*The picture shows the Chinese version.*

## Saving and privacy

- **Changes go into the original file in your workspace.** A save by hand, the automatic save of the editor, a quick edit, and the Office tools of the AI can all write to it. If a file has a complex layout, embedded objects, or formulas, try it with a copy first.
- If another program changes a file and you have no edits of your own, the open document in front loads the new version by itself. If you have edits, you can select **Save a copy**, **Keep my version**, or **Load the version on the disk**. The plugin never merges the two versions.
- For each file in each conversation, the plugin keeps at most 20 different older versions. Drafts and older versions are files on your computer, and the plugin does not encrypt them. They stay when you remove the plugin. See [Where your data is](docs/INSTALL.md#where-your-data-is).
- A quick edit with a model sends the selected text and your request to the current model. A conversation can also send the paths of the open files and the content that the model reads with its tools. Before you work with a confidential file, make sure that the model service meets your rules for data.
- Use the plugin on a computer that you trust and that only you use. The editor and the tool service are only for this computer, so do not forward their ports. The tool permissions and the model settings of DSH also apply to the plugin.

## Known limits

- You can edit `.docx`, `.xlsx`, and `.pptx` files in a local workspace. Templates work for Word and PowerPoint, and the new file is a `.docx` or `.pptx`. The old binary formats, macros, work on several devices at the same time, and separate rights for several people are not supported.
- The tool port of the editor accepts only connections from this computer and refuses requests from web pages, but it has no password. In theory, another program on the same computer can use it to read or change an open document. Such a change looks like a manual edit and shows no conflict message. Use the plugin on a computer that you trust and that only you use.
- When the AI deletes or moves whole paragraphs or tables in Word, version 0.4.0 can save a damaged file: the wrong order after you reject the change, a paragraph that is still there, or a file that does not open. The fault is in the GenOffice editor. The source code in this repository repairs it during `npm run setup`, so an editor that you built before needs one more `npm run setup`. When one content control holds more than one paragraph, the AI can move these paragraphs only together. When a moved paragraph or table has a bookmark, a comment, a note, a picture, a content control, or the end of a section, the text and the picture stay, but the decision on the move can lose the bookmark, the control, the section end with its page setup, the alternative text of the picture, or a part of the format. The content from before is under **Versions**.
- After a change by the AI in Excel, the file is saved at once, before the formulas are calculated again. Until the next save, the stored result of a formula can be the previous one. Excel calculates when it opens the file and shows the right result. A preview, or a program that reads the file directly, can show the old one.
- In the first seconds after you open an Excel file, formula cells can be blank.
- On a Mac, the plugin cannot always keep the access rights of a file that belongs to another user or group. Then it does not save the file, and it says why. You can use **Save a copy**.
- If DeepSeek Harness crashes, the editor process can keep running. It writes no original file, and a restart of the computer ends it.
- A quick edit of text can have at most 40 lines and 4,000 characters. In Excel, it works on one rectangular range of at most 100 cells. In PowerPoint, it works on at most 40 text boxes of one slide. If the editor cannot read a text box to its end, nothing is written.
- Models differ in how they use tools, in the form of their answers, and in speed. The automatic tests use a mock model. The real result depends on the model that you select in DSH.

## Licence

This project has the [Apache License 2.0](LICENSE).
