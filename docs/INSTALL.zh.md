<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# DSH MS Office Editor 安装指南

DSH MS Office Editor 基于 DSH Office Live。

[返回 README](../README.zh.md) · [English](INSTALL.md)

## 离线安装

以下离线包由原作者 jtliu0416 发布，只有中文界面，也不包含本分支的功能，例如 AI 修改的审阅。本分支不发布安装包。需要这些功能时，请在 [Windows](#从源码安装windows) 或 [Mac](#在-mac-上从源码安装) 上从源码安装。

适用于 Windows x64。v0.4.0 在 [DeepSeek Harness Desktop 0.3.0-rc.4](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4) 上验证了启动修复和打开文档。离线包内置配套编辑器，不会跟随 GenOffice 自动更新。使用云端模型仍需要联网。

1. 在 [GitHub Releases](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.4.0) 下载 `DSH-Office-Live-v0.4.0-win-x64.zip` 及其 `.sha256` 文件。请勿只下载 GitHub 自动附带的 Source code。
2. 在下载目录的 PowerShell 中运行以下命令。显示 `True` 后再继续。离线包没有独立的 Windows 代码签名，请遵守本机软件安装策略。

```powershell
$zip = 'DSH-Office-Live-v0.4.0-win-x64.zip'
$expected = ((Get-Content -LiteralPath "$zip.sha256" -Raw) -split '\s+')[0]
(Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash -eq $expected
```

3. 先启动一次 DSH，再保存并退出。若此前使用源码安装，先从原项目运行 `npm.cmd run remove:desktop`。安装器会保留其他来源的同名插件，避免误覆盖。
4. 完整解压 ZIP，在解压后的 `DSH-Office-Live` 文件夹中双击 `install.cmd`。安装器会逐文件校验、复制至当前用户的本地应用目录、启动编辑器自检，再备份和更新 DSH 桌面配置。成功后可以移走临时解压目录。
5. 重新打开 DSH，进入本地工作区会话，点击 **Office** 或右栏的 **＋ → Office**。建议先用副本测试编辑和保存。

离线版安装在 `%LOCALAPPDATA%\DSH-Office-Live\versions\v版本号`。无需单独设置 `DSH_OFFICE_RUNTIME`。双击该版本的 `check.cmd` 可验证运行文件和编辑器连接。

| 操作 | 完全退出 DSH 后执行 |
| --- | --- |
| 从 v0.3.1 升级 | 完整解压新版，双击新版的 `install.cmd`，无需先卸载。旧版本目录、用户模板和历史文件都会保留 |
| 修复缺失的启动项 | 用 v0.4.0 的 `install.cmd` 重新注册。安装器会识别保留基础组件的桌面配置，备份后补齐缺少的桌面宿主和 Office 启动项 |
| 回退插件和编辑器 | 打开旧版本安装目录，再运行它的 `install.cmd` |
| 卸载 | 运行 `uninstall.cmd` 解除当前离线版注册。确认不再需要回退后，可手动清理版本目录 |
| 修复损坏的安装 | 保留原有数据，先将损坏的版本目录备份到其他位置，再从校验过的 ZIP 重新安装。若目录联接已失效，请先按下文的手动恢复说明操作 |

插件回退只切换程序版本，不会回退工作区文档。文档恢复请使用编辑器的 **历史版本**。

如遇配置损坏，请完全退出客户端，保留 `profiles/desktop/package.json` 和其原有备份。将安装时生成的 `package.json.bak-office-*` 与当前配置对比，确认保留其他插件的更改后再恢复。请勿直接删除整个 DSH 配置目录。

## 源码构建准备

插件通过本地目录链接加载到 DeepSeek Harness 的 `desktop` 配置中。运行依赖包括桌面右侧栏、会话、模型和工具接口。以下是已验证的环境，其他 DSH 版本需要重新核对这些接口。

| 项目 | 已验证环境或安装建议 |
| --- | --- |
| 主机 | Windows x64，使用当前用户安装 |
| DSH | [桌面客户端](https://deepseek.com/harness) 0.3.0-rc.4，在「应用 → 关于 DeepSeek Harness」核对。仅安装命令行工具不能提供桌面窗口 |
| [Node.js](https://nodejs.org/) | 实测 24.16.0，npm 11.13.0。建议安装 Node.js 24 LTS |
| [Git for Windows](https://git-scm.com/download/win) | 用于获取插件及指定的 GenOffice 提交 |
| [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) | 选择「使用 C++ 的桌面开发」，包含 MSVC x64/x86 编译工具和 Windows SDK |
| [Rust](https://rustup.rs/) | stable，主机工具链 `x86_64-pc-windows-msvc`，实测 rustc 1.97.1 |
| 网络与磁盘 | 需要访问 GitHub、GitHub API、npm、crates.io 和 Electron 的发行资源。为源码、依赖和编译产物预留数 GB 空间 |

先打开一次 DSH，创建或选择一个本地工作区，配置可用模型。保存正在处理的文件，通过「应用 → 退出」完全退出 DSH。安装上述工具后重新打开 PowerShell，确认命令均可用。

```powershell
git --version
node --version
npm.cmd --version
rustc -vV
cargo --version
```

## 在 Mac 上从源码安装

适用于 Apple 芯片的 Mac（M1 或更新）。不支持 Intel Mac。没有 Mac 安装包，只能在本机编译一次。

**1. 准备工具**

| 工具 | 实测版本 | 获取方式 |
| --- | --- | --- |
| macOS | 27.2.1 | |
| [DeepSeek Harness](https://deepseek.com/harness) | 0.3.0-rc.4 | 先启动一次，生成第 3 步要修改的配置，并设置好可用的模型 |
| [Node.js](https://nodejs.org/) | 24.22.3 | 24 或更新 |
| Git 和编译工具 | Command Line Tools 27.2 | `xcode-select --install`，在窗口中点「安装」并等待完成 |
| [Rust](https://rustup.rs/) | 1.100.1 | 运行下面的命令，然后打开新的「终端」窗口 |

Rust 只用于编译编辑器的 Excel 部分。以下是官方安装命令的精简选项，约 0.6 GB；标准安装约 1.5 GB。

```sh
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- --profile minimal
```

请预留至少 7 GB 磁盘空间：编辑器约 2.1 GB，Command Line Tools 约 1.6 GB，Rust 0.6 至 1.5 GB，下载缓存约 0.3 GB。在「终端」中逐行运行以下命令，每个都应有输出。

```sh
node --version
git --version
xcode-select -p
rustc --version
```

**2. 下载并编译**

先进入可以长期保留此文件夹的位置，例如个人文件夹（`cd ~`）。不要使用由 iCloud 同步的文件夹。

> **0.5.0 版本尚未创建标签。** 在此之前，请去掉 `git clone` 命令中的 `--branch v0.5.0`。

```sh
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
cd dsh-office-live-0.5.0
npm ci --ignore-scripts
npm run setup
npm run check
```

此文件夹只包含这一个版本，Git 会显示一段关于「detached HEAD」的说明，属于正常情况。`npm run setup` 首次实测约 5 分钟，再次运行约 80 秒。缺少工具时，它会在下载之前说明缺什么、如何安装。npm 的警告属于正常情况。最后一行以 `web preloads written to` 开头即表示编译完成。`npm run check` 的最后一行应为 `GenOffice 已就绪，检测到 28 个编辑工具。`。第 3 步之前显示 `Office 尚未启用。` 是正常的。

**3. 接入 DeepSeek Harness**

保存工作，用 Command-Q 完全退出 DeepSeek Harness，在「终端」中进入该文件夹（例如 `cd ~/dsh-office-live-0.5.0`）并运行以下命令，再打开 DeepSeek Harness。新建一个本地会话并选择存放文件的文件夹，点击 **Office**，或点击右侧栏的 **＋ → Office**。如果没有 Office，请在插件页启用「DSH MS Office Editor」。建议先用副本测试。

```sh
npm run desktop
```

它会先备份桌面配置，只增加本插件。DeepSeek Harness 直接使用这个文件夹，请不要移动或删除它。

**更新、回退和移除**：见[升级和卸载](#升级和卸载)。若 Rust 只为本插件安装，可用 `rustup self uninstall` 移除。

**数据位置**：`~/.dsh/data/dsh-office-live`（草稿、历史版本、模板），只有当前用户可以读取。如需一并删除，请先移除插件，再删除此目录；其中的历史版本也会随之删除。各目录的用途见[存储位置和清理](#存储位置和清理)。

## 从源码安装（Windows）

在一个有写权限、路径简短的英文目录中执行。示例使用 `C:\Projects`，可换成自己的目录。

> **0.5.0 版本尚未创建标签。** 在此之前，请去掉 `git clone` 命令中的 `--branch v0.5.0`。

```powershell
New-Item -ItemType Directory -Force -Path C:\Projects
Set-Location C:\Projects
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
Set-Location dsh-office-live-0.5.0
npm.cmd ci --ignore-scripts
npm.cmd run setup
```

此文件夹只包含这一个版本，Git 会显示一段关于「detached HEAD」的说明，属于正常情况。

安装脚本会下载指定版本的编辑器源码，校验并应用补丁，再安装依赖、编译编辑器和原生组件。无需先在项目根目录运行 `npm install`。首次构建耗时取决于下载速度和编译环境。

如果想先确认源码能否获取和应用补丁，可以运行 `npm.cmd run setup -- --prepare-only`。此命令不编译，使用前仍需运行完整的 `npm.cmd run setup`。

完成后按顺序运行以下命令。出现错误请先解决当前步骤，避免带着不完整的运行时修改桌面配置。

```powershell
npm.cmd run check
npm.cmd run desktop
```

- `check` 会检查运行文件，在临时目录中启动本地编辑器并确认 Word、Excel、PPT 的关键工具可用。此步骤无需发送模型请求。
- `desktop` 备份桌面配置的 `package.json`，增加插件依赖和加载项，并在 `node_modules` 下创建指向项目的 Windows 目录联接。重复执行不会重复注册，也不会覆盖同名的其他插件，而是说明另一个文件夹的位置和移除方法。

像往常一样启动 DSH，进入本地会话并打开右侧栏的 **Office** 页。也可在默认安装路径下双击项目中的 `Start DSH Office.cmd`，它会检查插件注册并调用桌面程序。若 DSH 已经在运行，首次安装后仍需完全退出再启动。

## 复用运行时

如果你已有按[本项目脚本](../scripts/desktop-engine.mjs)适配并完整编译的 GenOffice 源码目录，可以跳过重新编译。该目录应包含 `apps` 和 `node_modules`。标准 GenOffice 安装包缺少这里使用的桌面适配。

在项目目录中先安装模板依赖，再用 PowerShell 设置实际路径。验证后保存到当前用户环境，让下次打开的 DSH 桌面应用也能使用。

```powershell
npm.cmd ci --ignore-scripts
$env:DSH_OFFICE_RUNTIME = 'C:\Projects\office-engine'
npm.cmd run check
```

仅在自检通过后执行以下命令。

```powershell
[Environment]::SetEnvironmentVariable('DSH_OFFICE_RUNTIME', $env:DSH_OFFICE_RUNTIME, 'User')
npm.cmd run desktop
```

完全退出后，从一个已获得该环境变量的进程启动 DSH。如果从开始菜单启动时读取不到新变量，请注销并重新登录 Windows。

## 升级和卸载

本节适用于 Windows 和 Mac 上的源码安装。使用原作者离线包的用户请参阅[离线安装](#离线安装)。

每个版本使用自己的文件夹和自己编译的编辑器。因此回退时无需重新编译，旧版本也不会误用新版本的编辑器。文档、历史版本、模板和未完成的审阅都不在这些文件夹中，以下每一步都会保留它们。

### 升级到新版本

**1.** 在旧文件夹旁边的新文件夹中获取并编译新版本。此时可以不退出 DSH，旧版本仍可使用。以下是 0.5.0 的命令。

> **0.5.0 版本尚未创建标签。** 在此之前，请去掉 `git clone` 命令中的 `--branch v0.5.0`。

Windows：

```powershell
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
Set-Location dsh-office-live-0.5.0
npm.cmd ci --ignore-scripts
npm.cmd run setup
npm.cmd run check
```

Mac：

```sh
git clone --branch v0.5.0 https://github.com/billchizhang/dsh-office-live.git dsh-office-live-0.5.0
cd dsh-office-live-0.5.0
npm ci --ignore-scripts
npm run setup
npm run check
```

**2.** 保存工作并完全退出 DSH。在 Mac 上，请将 `npm.cmd` 换成 `npm`。

| 位置 | 命令 |
| --- | --- |
| 旧文件夹 | `npm.cmd run remove:desktop`。如果安装的是原作者的离线包，请运行该版本的 `uninstall.cmd` |
| 新文件夹 | `npm.cmd run desktop` |

**3.** 重新打开 DSH。用文件副本检查右侧栏、选区、保存和 **历史版本**。更新 DSH 本身之后也建议这样检查。

如果设置过 `DSH_OFFICE_RUNTIME`，所有版本都会使用该目录中的编辑器。请移除此变量，或用新版本重新编译该编辑器。

### 回退到之前的版本

1. 先处理完未完成的审阅，保留或放弃每处修改。0.5.0 之前的版本没有审阅功能，会打开不含待处理修改的原文件。未处理完的审阅会留在磁盘上，回到 0.5.0 后仍可继续。
2. 保存工作并完全退出 DSH。
3. 在新文件夹中运行 `npm.cmd run remove:desktop`，再在旧文件夹中运行 `npm.cmd run desktop`，然后重新打开 DSH。

回退只更换程序，不会改动文档。要恢复文档的旧内容，请使用右侧栏的 **历史版本**。

### 删除旧文件夹

包含已编译编辑器的文件夹超过 2 GB。确定不再回退时，可以删除旧文件夹。删除前请确认 DSH 没有使用它：在当前文件夹中运行 `npm.cmd run desktop`，不应提示另一个文件夹。如果已经删除或移动了 DSH 仍在使用的文件夹，请在当前文件夹中先运行 `npm.cmd run remove:desktop`，再运行 `npm.cmd run desktop`。

### 卸载插件

先退出 DSH，在已接入的文件夹中运行以下命令。

```powershell
npm.cmd run remove:desktop
```

卸载仅移除本插件的加载项、依赖声明和目录联接。工作区文件、编辑器、历史版本、模板、未完成的审阅与配置备份都会保留。之后可以删除此文件夹。如果只是移动文件夹，请在此时移动，再在新位置运行 `npm.cmd run desktop`。若手动设置过 `DSH_OFFICE_RUNTIME`，请按需移除自己设置的环境变量。

## 存储位置和清理

DSH 的数据根目录在 Windows 上默认为 `%USERPROFILE%\.dsh`，在 Mac 上默认为 `~/.dsh`，也可由 `DSH_HOME` 指定。

| 相对路径 | 用途 |
| --- | --- |
| `profiles/desktop/package.json` | 桌面宿主的插件列表 |
| `profiles/desktop/package.json.bak-office-*` | 本插件修改配置前生成的备份 |
| `profiles/desktop/node_modules/dsh-office-live` | 到当前安装版本或源码项目的目录联接 |
| `data/dsh-office-live/templates` | 本机导入的模板原件副本，跨工作区共享。卸载和切换版本时保留 |
| `data/dsh-office-live/drafts` | 本地工作副本，可能包含尚未同步的更改 |
| `data/dsh-office-live/history` | 按会话和路径区分的历史文件，最多保留 20 个不同内容版本 |
| `data/dsh-office-live/reviews` | 未完成的审阅：工作副本、修改列表和整批修改之前的副本。会保留到每处修改都处理完为止，文件未加密 |
| `data/dsh-office-live/settings.json` | AI 修改审阅的开关 |
| `data/dsh-office-live/engine-*` | 编辑器进程使用的配置、缓存和临时文件 |

手动清理前请先退出 DSH，确认需要保留的文档已写回或备份。删除历史目录会失去回退能力。删除 `reviews` 目录会丢失 AI 待处理的修改和你在这些工作副本中的编辑，原文件不受影响。重新启动后会从工作区原件打开文件。

## 常见问题

| 现象 | 处理方式 |
| --- | --- |
| 找不到桌面配置 | 确认已启动过桌面应用，并核对当前账号和 `DSH_HOME`。检查桌面配置中是否有 `@deepseek-ai/dsh-desktop-host` |
| 没有 Office 入口，或已安装但开关是灰色 | 在插件页启用「DSH MS Office Editor」（原作者的 v0.4.0 离线包中名为「Office Live」）。若显示需要重启，请从应用菜单完全退出并重新打开 DSH，避免重复点击开关。进入本地会话，从右侧栏的 **＋** 查找 |
| 检测不到已有的桌面配置，或重启后仍未启用 | 完全退出 DSH。离线版运行 v0.4.0 的 `install.cmd`。源码版在原项目目录运行 `npm.cmd run check` 和 `npm.cmd run desktop`。再打开 DSH，通过右侧栏加载一份测试文件 |
| `npm run desktop` 提示桌面端已接入另一个文件夹中的插件 | 已接入的是另一个版本，或原作者的插件。未做任何更改。请按提示操作，或参阅[升级和卸载](#升级和卸载) |
| 找不到「从模板新建」 | 该入口在 Office 文件列表中。确认版本为 v0.4.0 或更新，并检查是否仍在加载旧的本地目录 |
| 提示找不到 fflate 或 @xmldom/xmldom | 源码版请在项目目录执行 `npm.cmd ci --ignore-scripts`，并重启 DSH。离线版请确认已完整解压 ZIP |
| GitHub HTTP 403 或 429 | 检查 GitHub API 的访问权限和请求限额。限额恢复后重试，已校验的补丁会被复用 |
| 下载或证书校验错误 | 检查网络、系统证书及公司代理配置。请保留 TLS 校验。安装脚本使用 Node.js 的系统证书支持 |
| 找不到 `link.exe`、Windows SDK 或 Rust | 安装 MSVC C++ 桌面开发组件及 Rust MSVC 工具链，重新打开 PowerShell |
| 编辑器启动失败 | 运行 `npm.cmd run check`，核对运行时路径、Electron 和原生表格组件。不要使用未经适配的上游二进制包 |
| 提示编辑器是旧版本，没有 AI 修改的审阅功能 | 退出 DSH，在项目目录运行 `npm.cmd run setup`，再打开 DSH |
| 文件冲突 | 可先「另存副本」。选择「保留我的版本」会归档外部版本并写回当前编辑，选择「载入磁盘版本」会保留当前内容到历史后读取磁盘文件 |
| 快改没有执行 | 确认模型已选择、选区可编辑、段落数量未超限。包含复杂结构的请求可通过对话处理 |

在 Mac 上，请将 `npm.cmd` 换成 `npm`。

反馈问题时请附 Windows 或 macOS、DSH、插件和 Node.js 版本、失败步骤与脱敏后的错误信息。请勿上传真实文档、会话日志、配置文件、编辑器 URL 或密钥。
