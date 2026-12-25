<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
🌐 **[English](README.md)** | **[中文](README.zh.md)**

# DSH MS Office Editor

**[Based on DSH Office Live by jtliu0416](https://github.com/jtliu0416/dsh-office-live)**

*Parts of this page are a translation of the [Chinese README](README.zh.md) by jtliu0416, brought up to date by the fork.*

Open Word, Excel, and PowerPoint files in the right sidebar of the [DeepSeek Harness](https://deepseek.com/harness) (DSH) desktop app. You can edit a file by hand, or let the AI in the conversation on the left change the same file. The changes of the AI wait until you keep or discard them, and only then the original file changes.

> **This is a fork with source code only.** You build it on your own computer, and there is no package to download. The maintainer makes it and maintains it for their own use, with no promise of support. Do not report a problem of this fork to the first author.

**Version 0.5.0** · **Windows x64** · **macOS (Apple silicon)** · **English and Chinese** · [Apache-2.0](LICENSE)

[Install from source](#install-from-source) · [Installation guide and problems](docs/INSTALL.md) · [Change log](CHANGELOG.md) · [Development and tests](CONTRIBUTING.md)

![A Word document in the panel. A list at the top shows two changes of the AI with the old and the new text and the buttons Keep and Discard. In the document below, the same changes are tracked changes](docs/images/en/word.png)

*The pictures on this page show the panel in a test page, with made-up documents. The changes in them come from direct tool calls and not from a model.*

## What this fork adds to DSH Office Live 0.4.0

- A [review](#review-the-changes-of-the-ai) of the changes that the AI makes in Word, Excel, and PowerPoint, before they reach your file
- Support for Macs with Apple silicon
- An English panel next to the Chinese one, and documents in both languages
- A repair for deleted and moved paragraphs and tables in Word, which 0.4.0 can save in a damaged file

**Do you want a package that is ready to install?** The first author, jtliu0416, has [one for Windows x64, version 0.4.0](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.4.0). This package has a Chinese panel, does not run on a Mac, and does not have the functions of this fork. See [Offline installation](docs/INSTALL.md#offline-installation).

The first author, DeepSeek, the makers of GenOffice, and Microsoft did not make or approve this fork.

## What you can do

| File | With a selection in the right sidebar | In the conversation on the left |
| --- | --- | --- |
| Word `.docx` | Polish, shorten, or rewrite normal body text, with tracked changes | Change a paragraph that you name, look at tracked changes, work with comments |
| Excel `.xlsx` | Translate or clean up the text in a range. Numbers and formulas are skipped | Read cells, change formulas, update much data at once |
| PowerPoint `.pptx` | Rewrite a title or several selected text boxes | Change content and layout on a slide that you name |

A quick edit of a selection uses the **Ask AI** button of the editor. A simple request about text goes directly to the model that you use in DSH, so you need no other API key. In Excel and PowerPoint, your computer can remove spaces at the start and the end and change text to upper or lower case with no model. If the request needs the earlier conversation, the whole document, or another file, use the conversation on the left.

## Review the changes of the AI

In Word, Excel, and PowerPoint, a change of the AI does not go into your original file at once. It goes into a draft, and the panel shows a list of all open changes. For a cell in Excel and a text in Word, it has the old and the new content.

- **Decide:** Use **Keep** or **Discard** for each change, or **Keep all** and **Discard all**. In Excel, a changed cell has a highlight, and when you select it, the same two buttons are next to it. In Word, each change is a tracked change with the author name `DSH (AI)`, and accept and reject under **Review** in the editor also work. Click a line of the list to see its place in the document.
- **When the original file changes:** After your last decision, the plugin puts the older version under **Versions** and saves the result. If you discard everything and made no edits of your own, it writes nothing. Until then, **Save**, the automatic save, and the tools of the AI write only the draft. Your own edits wait in the draft too, and the panel says so. If you load the version from the disk or restore an older version, the panel asks first, because this ends the review.
- **PowerPoint:** You decide on each step of the AI as a whole, and not on each element. An entry has the numbers of the slides, the count of the changed elements, and a note for what has no place on a slide, for example a deleted slide, a new order, speaker notes, or a layout. Each changed element has a frame in the editor, and the frames are not in the file. Click a slide number to go to the slide. **Discard** puts back only the slides of this step. If a later step of the AI or your own edits on these slides would also go away, the panel names them and asks first. A change of the layout, the theme, or the slide size goes back only together with everything that came after it. The removed state goes to **Versions**.
- **Batches in Word and Excel:** Some changes have no old value for each cell, or no tracked change in Word: a sort, new rows or columns, formats, sheets, page setup, charts, styles, or a table with a new structure. They are one entry in the list, and you can only keep or discard all of it. **Discard** puts back the state from before this step. If this also removes your later edits or later changes of the AI, the panel names them and asks first. The removed state goes to **Versions**.
- **The AI cannot decide:** While a review is open, the plugin refuses each request of the AI to save, keep, or discard. With your next message, the AI gets the list of what you kept and discarded.
- **Stop and continue:** You can close the file or quit DSH. The review is there again when you open the file in the same conversation. In another conversation, you see the file without the open changes, and a note tells you about the review.
- **Turn it off:** The switch **Review agent changes before saving** is at the bottom of the panel. It is on by default and applies to all files on this computer. When it is off, changes of the AI go into the original file at once, as in version 0.4.0. A review that is open stays until you decide.

![An Excel file in the panel with three changes of the AI. The changed cells have a highlight, and the buttons Keep and Discard are next to the selected cell](docs/images/en/excel.png)

## Languages

The panel in the right sidebar and its messages are in English and in Simplified Chinese. They follow the language setting of DeepSeek Harness. For every other language, they are in English. The menus of the editor use the same language.

- You can change the language while a file is open. The panel changes at once. The menus of the editor change when you open the file the next time. Edits that are not saved yet stay.
- The commands in a terminal use the language of your system. If it is not Chinese, they are in English.

## Install from source

You need these tools to build the plugin. If you already have a source build of the editor with the changes for DSH, see [Use a finished build of the editor](docs/INSTALL.md#use-a-finished-build-of-the-editor).

| Part | What you need |
| --- | --- |
| System | Windows x64, with a short folder path in English letters where you can write. Or a Mac with Apple silicon. Intel Macs are not supported |
| DeepSeek Harness | The [desktop app](https://deepseek.com/harness). See [Tested versions](#tested-versions). The lowest version that works is not known |
| Node.js and npm | Node.js 24 LTS and npm 11 are recommended. The plugin supports Node.js 22 from 22.19, and 24 or later. The build needs npm 10 or later |
| Build tools for Windows | Git, Rust stable with MSVC, and Visual Studio 2022 Build Tools with "Desktop development with C++" and the Windows SDK |
| Build tools for a Mac | The Command Line Tools of Xcode, which contain Git, and Rust |

**Mac:** Follow [Install from source on a Mac](docs/INSTALL.md#install-from-source-on-a-mac). The first build takes about 5 minutes.

**Windows:** Start the DSH desktop app one time, save your work, and quit it completely from the application menu. Then run these commands in PowerShell. The first build downloads other packages and needs several GB of disk space.

```powershell
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
Set-Location dsh-office-live-0.5.0
npm.cmd ci --ignore-scripts
npm.cmd run setup
npm.cmd run check
npm.cmd run desktop
```

Run the next command only when the one before it was successful. DSH loads the plugin through a link to this folder. So keep the project folder and its subfolder `.local/gen` after the installation. For a new version, the way back, and the removal, see [Update and remove](docs/INSTALL.md#update-and-remove).

## Tested versions

| System | Date | What ran |
| --- | --- | --- |
| macOS 27.2.1 on Apple silicon, Node.js 24.22.3 | 2026-12-24 | In DeepSeek Harness with the real model DeepSeek-V4.1-Flash: tasks for the AI in English and Chinese, the review and quick edits in all three file types, older versions, conflicts, a template, both languages of the panel, 10 normal quits, and one forced stop. Microsoft Office for Mac opens the saved files. With direct tool calls: build from a clean copy, update from the state before the review and back, and removal |
| Windows 11 x64, Node.js 24.24.0 | 2026-12-25 | In DeepSeek Harness 0.3.0-rc.4 with the real model DeepSeek-V4.1-Flash: the review in all three file types. There without a model: older versions, a conflict, a template, both languages of the panel, and the update from 0.4.0 and back. In 0.3.0-rc.5: files with their own access rights, and one change by the model in each file type. Microsoft Office opens the saved files. With direct tool calls: build from a clean copy, and the checks of the review and of Word |

The plugin is made for [DeepSeek Harness Desktop 0.3.0-rc.4](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4). Version 0.5.0 ran in it on the Mac and on Windows, and in 0.3.0-rc.5 on Windows. Another version of DeepSeek Harness can work, but nobody tested it.

## First use

1. Put a copy of a `.docx` file for tests into the workspace, and open it from the file list under **Office**.
2. Select a paragraph and click **Ask AI → Polish this passage → Send now**. Then look at the change in the list at the top of the right sidebar, and click **Keep** or **Discard**. After the last decision, the file is saved.
3. You can also write in the conversation on the left: "Use the Office tools to shorten the third paragraph of the report in the right sidebar to two sentences. Keep the numbers and the tracked changes." Before the AI starts, the plugin tries to save the files that are open in this conversation.
4. Click **Versions** to see the earlier content. **Restore** first keeps the current version, and then opens the file again.

![The version list of an example Excel file above the sheet, with a Restore button for each older version](docs/images/en/versions.png)

## Use templates

In the right sidebar, open **Office → New from template → Import templates** and select one or more `.docx`, `.dotx`, `.pptx`, or `.potx` files. A file can have at most 32 MB. Use templates that you trust, with no password and no macros. The templates stay on your computer, and you can use them in all workspaces. They are in the data folder of DSH under `data/dsh-office-live/templates` and never become a part of the plugin. To remove a template, move its file out of this folder.

Select a template, enter a name for the new file and the fields that you want to fill, and click **Create and open**. The new file goes to the current folder of the workspace. If a file with this name exists already, the panel asks for another name. A template can have marks such as `{{Project name}}` and `{{Date}}`. If you leave a field empty, its mark stays. If a template has no fields, the copy has all of its example text and everything else in it. So check comments, notes, and hidden pages before you share the file with others.

For example, import your own `Weekly report.pptx`, and then write in the conversation on the left: "Use the weekly report template and create this week's report from these meeting notes. Leave missing information empty for now." DSH can use the tool `office_template` to look at the fields and to create the copy. When the conversation looks at a template, its name and its text can go to the current model service. Select a model that the rules of your organization permit.

## Saving and privacy

- **Changes go into the original file in your workspace.** A save by hand and the automatic save of the editor write to it. Changes of the AI go there after your [review](#review-the-changes-of-the-ai). With the review turned off, a quick edit and the Office tools of the AI write to it at once. If a file has a complex layout, embedded objects, or formulas, try it with a copy first.
- If another program changes a file and you have no edits of your own, the open document in front loads the new version by itself. If you have edits, you can select **Save a copy**, **Keep my version**, or **Load the version on the disk**. The plugin never merges the two versions.
- For each file in each conversation, the plugin keeps at most 20 different older versions. Drafts, open reviews, and older versions are files on your computer, and the plugin does not encrypt them. Open reviews are in the data folder of DSH under `data/dsh-office-live/reviews` and stay until you decide. All of these files stay when you remove the plugin. See [Where your data is](docs/INSTALL.md#where-your-data-is).
- A quick edit with a model sends the selected text and your request to the current model. A conversation can also send the paths of the open files and the content that the model reads with its tools. Before you work with a confidential file, make sure that the model service meets your rules for data.
- Use the plugin on a computer that you trust and that only you use. The editor and the tool service are only for this computer, so do not forward their ports. The tool permissions and the model settings of DSH also apply to the plugin.

## Known limits

- You can edit `.docx`, `.xlsx`, and `.pptx` files in a local workspace. Templates work for Word and PowerPoint, and the new file is a `.docx` or `.pptx`. The old binary formats, macros, work on several devices at the same time, and separate rights for several people are not supported.
- The tool port of the editor accepts only connections from this computer and refuses requests from web pages, but it has no password. In theory, another program on the same computer can use it to read or change an open document. Such a change looks like a manual edit, shows no conflict message, and is not in the list of the review. Use the plugin on a computer that you trust and that only you use.
- When the AI deletes or moves whole paragraphs or tables in Word, version 0.4.0 can save a damaged file: the wrong order after you reject the change, a paragraph that is still there, or a file that does not open. The fault is in the GenOffice editor. The source code in this repository repairs it during `npm run setup`, so an editor that you built before needs one more `npm run setup`. When one content control holds more than one paragraph, the AI can move these paragraphs only together. When a moved paragraph or table has a bookmark, a comment, a note, a picture, a content control, or the end of a section, the text and the picture stay, but **Keep** can lose the bookmark, the control, the section end with its page setup, the alternative text of the picture, or a part of the format. Such a move is one entry in the list of the review, and **Discard** puts everything back.
- The review has only changes that the AI makes with the Office tools and with a quick edit. If the AI changes a file with a command or a script, the change goes directly into the file and is not in the list. The open document then handles it like a change by another program.
- DeepSeek Harness can let the AI control apps on the screen (computer use), and it asks you for each app. If you allow this for DeepSeek Harness itself, the AI can press the buttons in the panel as you can, also **Keep** and **Save**. Refuse it if you want to decide on the changes yourself.
- If DSH or the computer stops suddenly during a review, the changes of the AI and your decisions are there again. Your own edits of the last 10 seconds can be missing. A text in an Excel cell, in a text box of PowerPoint, or in the speaker notes counts as an edit only after you leave the place, also when you quit DSH.
- The review compares presentations of up to 128 MB slide by slide. In a larger one, each step of the AI is one entry for the full file, with no slide numbers and no frames.
- When the review is off and the AI changes an Excel file, the file is saved at once, before the formulas are calculated again. Until the next save, the stored result of a formula can be the previous one. Excel calculates when it opens the file and shows the right result. A preview, or a program that reads the file directly, can show the old one.
- In the first seconds after you open an Excel file, formula cells can be blank. A formula with no stored result in the file, for example in a file that a script made, also gets no result from a save in the editor. Excel calculates it when it opens the file.
- On a Mac, the plugin cannot always keep the access rights of a file that belongs to another user or group. Then it does not save the file, and it says why. You can use **Save a copy**.
- On Windows, a file can have other access rights than its folder, for example when only you can open it. The plugin cannot save such a file in a folder that permits no new folders or no change of rights. It says why, and your changes stay in the draft. Move the file to another folder before you edit it.
- If DeepSeek Harness crashes, the editor process can keep running. It writes no original file, and a restart of the computer ends it.
- A quick edit of text can have at most 40 lines and 4,000 characters. In Excel, it works on one rectangular range of at most 100 cells. In PowerPoint, it works on at most 40 text boxes of one slide. If the editor cannot read a text box to its end, nothing is written.
- Models differ in how they use tools, in the form of their answers, and in speed. The automatic tests use a mock model. The real result depends on the model that you select in DSH.

## Licence

This project has the [Apache License 2.0](LICENSE).
