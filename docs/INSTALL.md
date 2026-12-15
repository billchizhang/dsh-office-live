# DSH Office Live 安装指南

[返回 README](../README.md)

## 版本和准备工作

插件通过本地目录链接加载到 DeepSeek Harness 的 `desktop` 配置中。运行依赖包括桌面右侧栏、会话、模型和工具接口。以下是已验证的环境，其他 DSH 版本需要重新核对这些接口。

| 项目 | 已验证环境或安装建议 |
| --- | --- |
| 主机 | Windows x64，使用当前用户安装 |
| DSH | [桌面客户端](https://deepseek.com/harness) 0.3.0-rc.2，在「应用 → 关于 DeepSeek Harness」核对。仅安装命令行工具不能提供桌面窗口 |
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

## 从源码安装

在一个有写权限、路径简短的英文目录中执行。示例使用 `C:\Projects`，可换成自己的目录。

```powershell
New-Item -ItemType Directory -Force -Path C:\Projects
Set-Location C:\Projects
git clone https://github.com/jtliu0416/dsh-office-live.git
Set-Location dsh-office-live
npm.cmd run setup
```

安装脚本会下载固定版本的 GenOffice 和 KnowWork 补丁，校验补丁 SHA-256，按顺序应用后再进行桌面适配。接着安装上游依赖并编译编辑器、表格原生组件和 Electron 外壳。无需先在项目根目录运行 `npm install`。首次构建耗时取决于下载速度和编译环境。

如果想先确认源码能否获取和应用补丁，可以运行 `npm.cmd run setup -- --prepare-only`。此命令不编译，使用前仍需运行完整的 `npm.cmd run setup`。

完成后按顺序运行以下命令。出现错误请先解决当前步骤，避免带着不完整的运行时修改桌面配置。

```powershell
npm.cmd run check
npm.cmd run desktop
```

- `check` 会检查运行文件，在临时目录中启动本地编辑器并确认 Word、Excel、PPT 的关键工具可用。此步骤无需发送模型请求。
- `desktop` 备份桌面配置的 `package.json`，增加插件依赖和加载项，并在 `node_modules` 下创建指向项目的 Windows 目录联接。重复执行不会重复注册，也不会覆盖同名的其他插件。

像往常一样启动 DSH，进入本地会话并打开右侧栏的 **Office** 页。也可在默认安装路径下双击项目中的 `启动 DSH Office.cmd`，它会检查插件注册并调用桌面程序。若 DSH 已经在运行，首次安装后仍需完全退出再启动。

## 复用运行时

如果你已有按[本项目脚本](../scripts/desktop-engine.mjs)适配并完整编译的 GenOffice 源码目录，可以跳过重新编译。该目录应包含 `apps` 和 `node_modules`。标准 GenOffice 安装包缺少这里使用的桌面适配。

在项目目录的 PowerShell 中设置实际路径，验证后保存到当前用户环境，让下次打开的 DSH 桌面应用也能使用。

```powershell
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

升级前请保存文件、关闭 DSH，并在原项目目录运行以下命令。

```powershell
git pull --ff-only
npm.cmd run setup
npm.cmd run check
npm.cmd run desktop
```

如果上游版本变化导致 `.local/gen` 与锁定版本不匹配，先把旧运行时备份到另一个位置，再重新执行构建。更新 DSH 后，建议用测试文件验证右栏、选区、保存和回退。

卸载前先关闭 DSH，在原项目目录执行以下命令。

```powershell
npm.cmd run remove:desktop
```

卸载仅移除本插件的加载项、依赖声明和目录联接。工作区文件、编辑器、历史记录与配置备份都会保留。若要移动项目，应先卸载，移动后再重新注册。若手动设置过 `DSH_OFFICE_RUNTIME`，请按需移除自己设置的环境变量。

## 存储位置和清理

DSH 的数据根目录默认为 `%USERPROFILE%\.dsh`，也可由 `DSH_HOME` 指定。

| 相对路径 | 用途 |
| --- | --- |
| `profiles/desktop/package.json` | 桌面宿主的插件列表 |
| `profiles/desktop/package.json.bak-office-*` | 本插件修改配置前生成的备份 |
| `profiles/desktop/node_modules/dsh-office-live` | 到源码项目的目录联接 |
| `data/dsh-office-live/drafts` | 本地工作副本，可能包含尚未同步的更改 |
| `data/dsh-office-live/history` | 按会话和路径区分的历史文件，最多保留 20 个不同内容版本 |
| `data/dsh-office-live/engine-*` | 编辑器进程使用的配置、缓存和临时文件 |

手动清理前请先退出 DSH，确认需要保留的文档已写回或备份。删除历史目录会失去回退能力。重新启动后会从工作区原件打开文件。

## 常见问题

| 现象 | 处理方式 |
| --- | --- |
| 找不到桌面配置 | 确认已启动过桌面应用，并核对当前账号和 `DSH_HOME`。检查桌面配置中是否有 `@deepseek-ai/dsh-desktop-host` |
| 没有 Office 入口 | 进入一个本地会话，从右侧栏的 **＋** 查找。确认安装目录没有移动，然后运行 `npm.cmd run desktop` 并完全重启 |
| GitHub HTTP 403 或 429 | 检查 GitHub API 的访问权限和请求限额。限额恢复后重试，已校验的补丁会被复用 |
| 下载或证书校验错误 | 检查网络、系统证书及公司代理配置。请保留 TLS 校验。安装脚本使用 Node.js 的系统证书支持 |
| 找不到 `link.exe`、Windows SDK 或 Rust | 安装 MSVC C++ 桌面开发组件及 Rust MSVC 工具链，重新打开 PowerShell |
| 编辑器启动失败 | 运行 `npm.cmd run check`，核对运行时路径、Electron 和原生表格组件。不要使用未经适配的上游二进制包 |
| 文件冲突 | 可先「另存副本」。选择「保留我的版本」会归档外部版本并写回当前编辑，选择「载入磁盘版本」会保留当前内容到历史后读取磁盘文件 |
| 快改没有执行 | 确认模型已选择、选区可编辑、段落数量未超限。包含复杂结构的请求可通过对话处理 |

反馈问题时请附 Windows、DSH、插件和 Node.js 版本、失败步骤与脱敏后的错误信息。请勿上传真实文档、会话日志、配置文件、编辑器 URL 或密钥。
