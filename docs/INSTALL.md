<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# Install DSH MS Office Editor

DSH MS Office Editor is based on DSH Office Live.

[Back to the README](../README.md) · [Chinese (中文)](INSTALL.zh.md)

*This guide is a translation of the [Chinese guide](INSTALL.zh.md) by jtliu0416, brought up to date by the fork.*

## Offline installation

The first author, jtliu0416, released this offline package. Its panel is in Chinese only, and it does not have the functions of this fork, such as the review of agent changes. This fork publishes no package. If you want these functions, install from source: on [Windows](#install-from-source-on-windows) or on a [Mac](#install-from-source-on-a-mac).

The package is for Windows x64. For v0.4.0, the repair of the start and the opening of documents were checked in [DeepSeek Harness Desktop 0.3.0-rc.4](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4). The package contains its own editor, which does not update itself with GenOffice. A model in the cloud still needs the internet.

1. From [GitHub Releases](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.4.0), download `DSH-Office-Live-v0.4.0-win-x64.zip` and its `.sha256` file. The Source code archive that GitHub adds is not enough.
2. Open PowerShell in the download folder and run the commands below. Go on only when the answer is `True`. The package has no Windows code signature of its own. Follow the rules for software on your computer.

```powershell
$zip = 'DSH-Office-Live-v0.4.0-win-x64.zip'
$expected = ((Get-Content -LiteralPath "$zip.sha256" -Raw) -split '\s+')[0]
(Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -eq $expected
```

3. Start DSH one time, save your work, and quit it. If you installed the plugin from source before, first run `npm.cmd run remove:desktop` in the old project folder. The installer does not replace a plugin with the same name from another place.
4. Unpack all of the ZIP. In the new folder `DSH-Office-Live`, double-click `install.cmd`. The installer checks each file, copies the files into the local application folder of your user, and starts the editor for a test. Then it makes a backup of the desktop profile of DSH and changes the profile. After that, you can delete the unpacked folder.
5. Open DSH again and go to a conversation with a local workspace. Click **Office**, or **+ → Office** in the right sidebar. Try to edit and save a copy of a file first.

The offline version is in `%LOCALAPPDATA%\DSH-Office-Live\versions\v<version>`. You do not need to set `DSH_OFFICE_RUNTIME`. To check the program files and the connection to the editor, double-click `check.cmd` of this version.

| Task | What to do after you quit DSH completely |
| --- | --- |
| Update from v0.3.1 | Unpack all of the new version and double-click its `install.cmd`. You do not need to remove the old version first. The old program folder, your templates, and the older versions of your files stay |
| Repair a missing start entry | Run `install.cmd` of v0.4.0 again. If the desktop profile still has its basic parts, the installer makes a backup and adds the missing entries of the desktop app and of Office |
| Go back to an older plugin and editor | Open the program folder of the old version and run its `install.cmd` |
| Remove | Run `uninstall.cmd`. It removes this offline version from DSH. When you are sure that you do not want to go back, you can delete the program folders by hand |
| Repair a damaged installation | Keep your data. Move the damaged program folder to another place as a backup, and install again from the checked ZIP. If the folder link is broken, follow the steps for a damaged profile below first |

When you go back to an older plugin, only the program changes, and not the documents in your workspace. To get back older content of a document, use **Versions** in the panel.

If the profile is damaged, quit the app completely and keep `profiles/desktop/package.json` and all of its backups. Compare the file `package.json.bak-office-*` from the installation with the present profile. Make sure that the changes of other plugins stay, and then restore it. Do not delete the whole profile folder of DSH.

## Prepare Windows for the build

DeepSeek Harness loads the plugin through a link to a local folder, which is in its `desktop` profile. The plugin needs the right sidebar, the conversations, the models, and the tools of the desktop app. The table shows what was tested. In another version of DSH, these parts must be checked again.

| Part | What was tested, or what to install |
| --- | --- |
| Computer | Windows x64, with an installation for the current user |
| DSH | The [desktop app](https://deepseek.com/harness) 0.3.0-rc.4. You see the version under "Application → About DeepSeek Harness". The command line tool alone has no desktop window |
| [Node.js](https://nodejs.org/) | Tested with 24.16.0 and npm 11.13.0. Node.js 24 LTS is recommended |
| [Git for Windows](https://git-scm.com/download/win) | Gets the plugin and the fixed version of GenOffice |
| [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) | Select "Desktop development with C++", with the MSVC x64/x86 build tools and the Windows SDK |
| [Rust](https://rustup.rs/) | stable, with the host toolchain `x86_64-pc-windows-msvc`. Tested with rustc 1.97.1 |
| Network and disk | Access to GitHub, the GitHub API, npm, crates.io, and the release files of Electron. Keep several GB free for the source code, the packages, and the build |

Open DSH one time, create or select a local workspace, and set up a model. Save the files that you work on, and quit DSH completely with "Application → Exit". Install the tools above. Then open a new PowerShell window and make sure that each command works.

```powershell
git --version
node --version
npm.cmd --version
rustc -vV
cargo --version
```

## Install from source on a Mac

This is for a Mac with Apple silicon (M1 or later). Intel Macs are not supported. There is no package for the Mac: you build the editor one time on your own computer.

**1. Get the tools**

| Tool | Tested version | How to get it |
| --- | --- | --- |
| macOS | 27.2.1 | |
| [DeepSeek Harness](https://deepseek.com/harness) | 0.3.0-rc.4 | Start it one time first, because this makes the profile that step 3 changes. Also set up a model |
| [Node.js](https://nodejs.org/) | 24.22.3 | 24 or later |
| Git and the build tools | Command Line Tools 27.2 | Run `xcode-select --install`, click "Install" in the window, and wait until it finishes |
| [Rust](https://rustup.rs/) | 1.100.1 | Run the command below, then open a new Terminal window |

Rust is only needed to build the Excel part of the editor. This is the official command with its small option, about 0.6 GB. The standard installation takes about 1.5 GB.

```sh
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- --profile minimal
```

Keep at least 7 GB of disk space free: about 2.1 GB for the editor, 1.6 GB for the Command Line Tools, 0.6 to 1.5 GB for Rust, and 0.3 GB for downloads. In Terminal, run these commands one by one. Each one must give an answer.

```sh
node --version
git --version
xcode-select -p
rustc --version
```

**2. Download and build**

First go to a place where the folder can stay, for example your home folder (`cd ~`). Do not use a folder that iCloud synchronizes.

> **Version 0.5.0 has no tag yet.** Until it has one, leave out `--branch v0.5.0` in the `git clone` command.

```sh
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
cd dsh-office-live-0.5.0
npm ci --ignore-scripts
npm run setup
npm run check
```

The folder holds exactly this one version, and Git explains this with a long note about a "detached HEAD". That is normal. On the test computer, the first `npm run setup` took about 5 minutes, and a later one about 80 seconds. When a tool is missing, it says which one and how to get it before it downloads anything. Warnings from npm are normal. The build is complete when the last line starts with `web preloads written to`. The last line of `npm run check` must be `GenOffice is ready. It has 28 editing tools.` Before step 3 it also says `Office is not enabled yet.` That is normal.

**3. Connect it to DeepSeek Harness**

Save your work and quit DeepSeek Harness completely with Command-Q. In Terminal, go to the folder (for example `cd ~/dsh-office-live-0.5.0`) and run the command below. Then open DeepSeek Harness again. Start a new local conversation, choose the folder with your files, and click **Office**, or **+ → Office** in the right sidebar. If there is no Office, enable "DSH MS Office Editor" on the Plugins page. Try it with a copy of a file first.

```sh
npm run desktop
```

The command first makes a backup of the desktop profile, and adds only this plugin. DeepSeek Harness uses this folder directly, so do not move or delete it.

**Update, go back, and remove:** See [Update and remove](#update-and-remove). If you installed Rust only for this plugin, `rustup self uninstall` removes it.

**Your data:** The drafts, the older versions, and the templates are in `~/.dsh/data/dsh-office-live`. Only your user can read this folder. If you want to delete it too, remove the plugin first, and then delete the folder. This also deletes the older versions of your documents. For what is in each folder, see [Where your data is](#where-your-data-is).

## Install from source on Windows

First [prepare Windows for the build](#prepare-windows-for-the-build). Use a folder where you can write, with a short path in English letters. The example uses `C:\Projects`, but you can take another folder.

> **Version 0.5.0 has no tag yet.** Until it has one, leave out `--branch v0.5.0` in the `git clone` command.

```powershell
New-Item -ItemType Directory -Force -Path C:\Projects
Set-Location C:\Projects
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
Set-Location dsh-office-live-0.5.0
npm.cmd ci --ignore-scripts
npm.cmd run setup
```

The folder holds exactly this one version, and Git explains this with a long note about a "detached HEAD". That is normal.

The setup downloads the source code of one fixed version of the editor, checks the patches, and applies them. Then it installs the packages and builds the editor and its native parts. You do not need to run `npm install` in the project folder first. The time of the first build depends on your internet connection and your computer.

To see first if the source code and the patches can be downloaded and applied, run `npm.cmd run setup -- --prepare-only`. This command does not build anything. Before you use the plugin, you still need the full `npm.cmd run setup`.

Then run these commands in this order. If there is an error, solve it before you go on. Otherwise you change the desktop profile while the editor is not complete.

```powershell
npm.cmd run check
npm.cmd run desktop
```

- `check` looks at the program files, starts the editor with a temporary folder, and makes sure that the most important tools for Word, Excel, and PowerPoint work. It sends no request to a model.
- `desktop` makes a backup of `package.json` in the desktop profile and adds the plugin there. In `node_modules`, it makes a Windows folder link to the project. If you run it again, it does not add the plugin a second time. It never replaces another plugin with the same name. It names the other folder and how to remove it.

Start DSH as usual, go to a local conversation, and open **Office** in the right sidebar. If DSH is installed in its normal folder, you can also double-click `Start DSH Office.cmd` in the project. It checks that the plugin is registered and starts the desktop app. If DSH was open during the first installation, quit it completely and start it again.

## Use a finished build of the editor

You can skip the build if you already have a source folder of GenOffice that was changed by the [script of this project](../scripts/desktop-engine.mjs) and built completely. The folder must contain `apps` and `node_modules`. The normal GenOffice installation does not work, because it does not have the changes for the desktop app.

In the project folder, install the packages for the templates first. Then set the real path in PowerShell. After the check, the last commands save the path for your user, so that the DSH desktop app can use it the next time.

```powershell
npm.cmd ci --ignore-scripts
$env:DSH_OFFICE_RUNTIME = 'C:\Projects\office-engine'
npm.cmd run check
```

Run these commands only when the check was successful.

```powershell
[Environment]::SetEnvironmentVariable('DSH_OFFICE_RUNTIME', $env:DSH_OFFICE_RUNTIME, 'User')
npm.cmd run desktop
```

Quit DSH completely, and start it from a program that already has this variable. If DSH does not see the variable when you start it from the Start menu, sign out of Windows and sign in again.

## Update and remove

This part is for an installation from source, on Windows and on a Mac. For the package of the first author, see [Offline installation](#offline-installation).

Each version has its own folder with its own built editor. So you can go back without a new build, and an old version never runs with the editor of a new one. Your documents, older versions, templates, and open reviews are not in these folders. They stay in each of the steps below.

### Update to a new version

**1.** Get and build the new version in a new folder next to the old one. DSH can stay open, and the old version still works. These are the commands for 0.5.0.

> **Version 0.5.0 has no tag yet.** Until it has one, leave out `--branch v0.5.0` in the `git clone` command.

Windows:

```powershell
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
Set-Location dsh-office-live-0.5.0
npm.cmd ci --ignore-scripts
npm.cmd run setup
npm.cmd run check
```

Mac:

```sh
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
cd dsh-office-live-0.5.0
npm ci --ignore-scripts
npm run setup
npm run check
```

**2.** Save your work and quit DSH completely. On a Mac, use `npm` in place of `npm.cmd`.

| Where | Command |
| --- | --- |
| In the old folder | `npm.cmd run remove:desktop`. For the offline package of the first author, run `uninstall.cmd` of the version that is installed |
| In the new folder | `npm.cmd run desktop` |

**3.** Open DSH again. With a copy of a file, check the right sidebar, a selection, a save, and **Versions**. Do the same after an update of DSH itself.

If you set `DSH_OFFICE_RUNTIME`, all versions use the editor in that folder. Remove the variable, or build that editor again with the new version.

### Go back to the version before

1. Finish your open reviews: keep or discard each change. A version before 0.5.0 does not know reviews and opens the original file without the open changes. A review that you leave open stays on the disk. It is there again when you come back to 0.5.0.
2. Save your work and quit DSH completely.
3. In the new folder, run `npm.cmd run remove:desktop`. Then run `npm.cmd run desktop` in the old folder, and open DSH again.

This changes only the program and not your documents. To get back older content of a document, use **Versions** in the panel.

### Delete an old folder

A folder with a built editor needs more than 2 GB. When you do not want to go back any more, delete the old folder. Before that, make sure that DSH does not use it: `npm.cmd run desktop` in your present folder must report no other folder. If you deleted or moved a folder that DSH still uses, run `npm.cmd run remove:desktop` and then `npm.cmd run desktop` in your present folder.

### Remove the plugin

Quit DSH first, and run this command in the folder that is connected.

```powershell
npm.cmd run remove:desktop
```

This removes only the start entry, the dependency entry, and the folder link of this plugin. The files of your workspace, the editor, the older versions, the templates, the open reviews, and the backups of the profile stay. After that you can delete the folder. If you only want to move the folder, move it now, and then run `npm.cmd run desktop` in it. If you set `DSH_OFFICE_RUNTIME` by hand, remove this variable if you do not need it any more.

## Where your data is

The data folder of DSH is `%USERPROFILE%\.dsh` on Windows and `~/.dsh` on a Mac. `DSH_HOME` can set another folder.

| Path in the data folder | What it is for |
| --- | --- |
| `profiles/desktop/package.json` | The list of plugins of the desktop app |
| `profiles/desktop/package.json.bak-office-*` | Backups that this plugin made before it changed the profile |
| `profiles/desktop/node_modules/dsh-office-live` | A folder link to the installed version or to the source project |
| `data/dsh-office-live/templates` | Copies of the templates that you imported, for all workspaces. They stay when you remove the plugin or change its version |
| `data/dsh-office-live/drafts` | Drafts of your documents. They can have changes that are not in the original file yet |
| `data/dsh-office-live/history` | Older versions, separate for each conversation and each path, with at most 20 different versions |
| `data/dsh-office-live/reviews` | Open reviews: the draft, the list of changes, and copies from before a batch. A review stays until you decide on each change. The files are not encrypted |
| `data/dsh-office-live/settings.json` | The switch for the review of agent changes |
| `data/dsh-office-live/engine-*` | Settings, cache, and temporary files of the editor process |

Before you delete something by hand, quit DSH, and make sure that each document that you need is saved to its original file or has a backup. If you delete the history folder, you cannot go back to older versions any more. If you delete the `reviews` folder, the open changes of the AI and your edits in these drafts are lost, and the original files stay as they are. After the next start, the files open from the originals in the workspace.

## Common problems

| What you see | What to do |
| --- | --- |
| The desktop profile is not found | Make sure that you started the desktop app one time, and check your user account and `DSH_HOME`. Look for `@deepseek-ai/dsh-desktop-host` in the desktop profile |
| There is no Office entry, or the plugin is installed and its switch is grey | Enable "DSH MS Office Editor" on the Plugins page. In the v0.4.0 package of the first author, the name is "Office Live". If the page says that a restart is needed, quit DSH completely from the application menu and open it again. Do not click the switch again and again. Then go to a local conversation and look under **+** in the right sidebar |
| An existing desktop profile is not found, or the plugin is still not enabled after a restart | Quit DSH completely. For the offline version, run `install.cmd` of v0.4.0. For an installation from source, run `npm.cmd run check` and `npm.cmd run desktop` in the project folder. Then open DSH and open a test file in the right sidebar |
| `npm run desktop` says that the desktop app already uses the plugin in another folder | Another version is connected, or the plugin of the first author. Nothing was changed. Follow the message, or see [Update and remove](#update-and-remove) |
| There is no "New from template" | It is in the file list under Office. Make sure that you have v0.4.0 or later, and that DSH does not still load an old folder |
| A message says that fflate or @xmldom/xmldom is not found | From source: run `npm.cmd ci --ignore-scripts` in the project folder and start DSH again. Offline version: make sure that you unpacked all of the ZIP |
| GitHub HTTP 403 or 429 | Check your access to the GitHub API and its limit of requests. Try again when the limit is over. Patches that were checked already are used again |
| An error in a download or a certificate | Check the network, the certificates of the system, and the proxy of your company. Do not turn off the TLS check. The setup uses the certificates of the system through Node.js |
| `link.exe`, the Windows SDK, or Rust is not found | Install "Desktop development with C++" with MSVC and the Rust toolchain for MSVC, and open a new PowerShell window |
| The editor does not start | Run `npm.cmd run check`, and check the path of the editor, Electron, and the native part for spreadsheets. Do not use a GenOffice program without the changes for DSH |
| A message says that the editor is from an older build and has no review of agent changes | Quit DSH, run `npm.cmd run setup` in the project folder, and open DSH again |
| A file has a conflict | You can use **Save a copy** first. **Keep my version** puts the outside version into the list of older versions and writes your edits to the file. **Load the version on the disk** puts your content into the list of older versions and then loads the file from the disk |
| A quick edit does nothing | Make sure that a model is selected, that the selection can be edited, and that it does not have too many paragraphs. For a request with a complex structure, use the conversation |

On a Mac, write `npm` in place of `npm.cmd`.

When you report a problem, include the versions of Windows or macOS, DSH, the plugin, and Node.js, the step that failed, and the error message without private data. Do not upload real documents, logs of a conversation, configuration files, the address of the editor, or keys.
