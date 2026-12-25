<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# DSH Office Live

**[Based on DSH Office Live by jtliu0416](https://github.com/jtliu0416/dsh-office-live)** · **[本项目基于 jtliu0416 的 DSH Office Live](https://github.com/jtliu0416/dsh-office-live)**

> **This is a fork.** Today it has the same functions as DSH Office Live 0.4.0, and it also runs on Macs with Apple silicon. Planned and not available yet: an English interface and a review of the changes of the AI before they reach your file. The fork has source code only and publishes no installation package.
>
> **这是一个分支（fork）。** 目前功能与 DSH Office Live 0.4.0 相同，并支持 Apple 芯片的 Mac。计划中、尚未提供：英文界面，以及在 AI 的修改写入原文件之前逐条审阅。本分支只提供源代码，不发布安装包。

在 [DeepSeek Harness](https://deepseek.com/harness) 桌面端的右侧栏打开 Word、Excel 和 PowerPoint。你可以手动编辑，也可以让左侧对话中的 AI 修改同一份文件。Word 的 AI 修改会标记为 `DSH (AI)`，方便在「审阅」中逐条接受或拒绝。

**Windows x64** · **macOS（Apple 芯片，仅源码 / Apple silicon, from source）** · **DSH Desktop 0.3.0-rc.4** · **插件 v0.4.0** · [Apache-2.0](LICENSE)

**[下载 v0.4.0 Windows x64 离线包](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.4.0/DSH-Office-Live-v0.4.0-win-x64.zip)** · [校验文件](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.4.0/DSH-Office-Live-v0.4.0-win-x64.zip.sha256)

以上离线包和校验文件由原作者 jtliu0416 发布，不是本分支的发布内容。
*English:* The offline package and the checksum above are the release of the first author, jtliu0416, and not of this fork.

[安装与排错](docs/INSTALL.md) · [更新日志](CHANGELOG.md) · [开发与测试](CONTRIBUTING.md) · [报告原作者 v0.4.0 离线包的问题 / Report a problem with the v0.4.0 package of the first author](https://github.com/jtliu0416/dsh-office-live/issues)

该问题页面只用于原作者的 v0.4.0 离线包，请不要在那里报告本分支的问题。
*English:* That page is only for the v0.4.0 package of the first author. Do not report a problem of this fork there.

## v0.4.0 更新

| 改动 | 使用方式 |
| --- | --- |
| 修复桌面版启动 | 对已安装但缺少桌面宿主或 Office 启动项的配置，安装器会先备份再补齐。保留其他插件的启用状态和顺序 |
| 新增本机模板库 | 在 **Office → 从模板新建** 批量导入 Word 和 PPT 模板。填入字段即可创建并打开副本 |
| 支持对话套用模板 | 在左侧对话中指定模板名和生成要求。DSH 可以列出模板、查看字段、替换示例文字并生成新文件 |

**从 v0.3.1 离线版升级**　保存工作并完全退出 DSH，解压新版 ZIP，双击 `install.cmd`，再打开 DSH。无需先卸载旧版。若插件开关曾反复关闭，也可以用这套步骤修复。源码安装用户请按[源码升级步骤](docs/INSTALL.md#升级和卸载)操作。

![DSH 左侧对话提出改写要求，右侧 Word 显示署名修订和手动输入](docs/images/coediting.png)

*图中使用示例文档和模拟模型，演示插件实际处理修订的效果。*

## 可以做什么

| 文件 | 在右栏选中内容 | 在左侧对话中处理 |
| --- | --- | --- |
| Word `.docx` | 润色、精简、改写普通正文，保留修订 | 调整指定段落、查阅修订、处理批注 |
| Excel `.xlsx` | 翻译或清理区域内的文字，跳过数字与公式 | 读取单元格、修改公式、批量更新数据 |
| PowerPoint `.pptx` | 改写标题或选中的多个文本框 | 按页码和元素定位，修改内容与版式 |

选区快改沿用编辑器的 **AI 修改** 入口。简单文本请求直接使用 DSH 当前模型，无需另外配置 API Key。去除首尾空格、转大写和转小写可以在本机完成。需要参考历史对话、全文或其他文件时，请用左侧对话。

## Windows 离线安装

本节介绍的是原作者 jtliu0416 发布的 v0.4.0 离线包。本分支没有自己的安装包。
*English:* This section is about the v0.4.0 offline package, which is the release of the first author, jtliu0416. This fork has no package of its own.

[查看 GitHub Releases 和完整升级说明](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.4.0)

安装包已包含编译好的 GenOffice、表格组件和 Electron，无需安装 Git、Node.js、Rust 或 Visual Studio。

1. 安装 [DeepSeek Harness 桌面版](https://deepseek.com/harness)，至少启动一次。保存工作，从应用菜单完全退出 DSH。
2. 下载上面的 ZIP，完整解压到较短的本地路径。双击 **`install.cmd`**，等待校验和安装完成。
3. 打开 DSH，在本地会话中点击 **Office**，或点击右侧栏的 **＋ → Office**。

GitHub 自动生成的 **Source code** 压缩包仅包含源码。使用离线版请下载文件名以 **`win-x64.zip`** 结尾的附件。本项目的离线包未另行进行 Windows 代码签名，安装前请核对 SHA-256。

每个版本都携带固定的编辑器，GenOffice 上游升级不会改动当前安装。升级时安装新的发布包，旧版本会保留。若需回退，退出 DSH 后在旧版本目录中再次运行 `install.cmd`。详见[离线安装、升级和卸载](docs/INSTALL.md#离线安装)。

## 源码构建环境

以下编译工具仅供开发或自行构建时使用。已有适配的源码运行时可参阅[复用运行时](docs/INSTALL.md#复用运行时)。

| 环境 | 要求 |
| --- | --- |
| 系统 | Windows x64，使用可写、较短的英文目录。或 Apple 芯片的 Mac（实测 macOS 27.2.1），不支持 Intel Mac |
| DeepSeek Harness | 本版在 [Desktop 0.3.0-rc.4](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.4) 上验证了启动和打开文档。v0.3.1 曾在 rc.2 上验证，尚未确定最低兼容版本 |
| Node.js 与 npm | 推荐 Node.js 24 LTS、npm 11。插件声明支持 Node.js 22.19+ 的 22.x 或 24+，构建需要 npm 10+ |
| 编译环境 | Git、Rust stable MSVC、Visual Studio 2022 Build Tools 的「使用 C++ 的桌面开发」及 Windows SDK |

**Mac**：没有安装包，请按[在 Mac 上从源码安装](docs/INSTALL.md#在-mac-上从源码安装--install-from-source-on-a-mac)操作。需要 Node.js 24、Xcode 命令行工具和 Rust，首次编译约 5 分钟。
*English:* On a Mac there is no package. Follow [Install from source on a Mac](docs/INSTALL.md#在-mac-上从源码安装--install-from-source-on-a-mac). You need Node.js 24, the Command Line Tools of Xcode, and Rust. The first build takes about 5 minutes.

**Windows**：先启动一次 DSH 桌面应用，保存工作后从应用菜单完全退出。在 PowerShell 中执行以下命令。首次构建需要下载依赖并占用数 GB 磁盘空间。

```powershell
git clone https://github.com/billchizhang/dsh-office-live.git
Set-Location dsh-office-live
npm.cmd ci --ignore-scripts
npm.cmd run setup
npm.cmd run check
npm.cmd run desktop
```

每步成功后再运行下一步。源码安装通过目录链接加载，安装后请保留此项目目录及其 `.local/gen` 子目录。

## 第一次使用

1. 在工作区中放一份可供测试的 `.docx` 副本，从 Office 文件列表打开。
2. 选中一段正文，点击 **AI 修改 → 润色这段文字 → 立即发送**。完成后检查右栏顶部的保存状态，在 **审阅** 中查看修订。
3. 也可以在左侧输入「请用 Office 工具把右栏报告的第三段缩短到两句话，保留数字和修订」。插件会尝试在对话开始前保存当前会话中打开的文件。
4. 点击 **历史版本** 查看此前的内容。回退操作会先保留当前版本，然后重新打开文件。

![Excel 样例中的历史版本、回退入口和保留的数字单元格](docs/images/history.png)

## 使用本机模板

在右栏 **Office → 从模板新建 → 导入模板** 选择一份或多份 `.docx`、`.dotx`、`.pptx` 或 `.potx` 文件。每份最多 32 MB，使用可信且无密码、无宏的模板。模板在本机跨工作区共享，存放在 DSH 数据目录下的 `data/dsh-office-live/templates`，不会打包进插件。要移除模板，可在该目录中移走对应文件。

选择模板，输入新文件名和要填的字段，再点 **创建并打开**。输出文件保存在当前工作区目录，重名时会提示改名。可在模板中使用 `{{项目名称}}`、`{{日期}}` 等标记。留空会保留标记。未设置字段时，将复制原来的示例文字和所有附带内容，请检查批注、备注和隐藏页面后再对外分享。

例如，导入自己的 `周报.pptx` 后，可以在左侧输入「用周报模板，根据本次会议记录生成本周汇报，缺少的信息先留空」。DSH 可使用 `office_template` 查看字段并创建副本。对话模式查看模板时，模板名称和文字可能发送给当前模型服务。请按组织要求选择模型。

![用示例 Word 模板填写新文件名、标题和主题](docs/images/template-form.png)

## 保存与隐私

- **修改会写回工作区原件。** 手动保存、编辑器自动保存、快改和 Office 编辑工具都可能触发写回。建议先用副本测试复杂排版、嵌入对象或公式。
- 文件被外部程序修改时，未编辑的前台文档会自动刷新。有本地改动时可选择 **另存副本**、**保留我的版本** 或 **载入磁盘版本**。插件不会自动合并两边内容。
- 每个会话的每份文件最多保留 20 个不同历史版本。工作副本和历史版本在本机以未单独加密的文件保存。卸载插件会保留这些数据。详见[存储位置和清理](docs/INSTALL.md#存储位置和清理)。
- 模型快改会把选区文字和修改要求发送给当前模型。对话模式还可能包含已打开的文件路径和模型调用工具读取的内容。处理敏感文件前，请确认模型服务符合你的数据使用要求。
- 适用于可信的单用户电脑。编辑器和工具服务仅供本机使用，请勿对外转发端口。插件仍受 DSH 的工具权限与模型配置影响。

## 已知限制

- 可编辑本地工作区中的 `.docx`、`.xlsx`、`.pptx`。模板新建支持 Word 和 PPT，输出为 `.docx` 或 `.pptx`。不提供旧版二进制格式、宏、跨设备协同或多人权限隔离的兼容保证。
- 编辑器的工具端口只接受本机连接，会拒绝来自网页的请求，但没有设置密码。同一台电脑上的其他程序理论上可以通过它读取或修改已打开的文档。这类改动看起来与手动编辑相同，不会触发冲突提示。请在自己信任的单用户电脑上使用。
  *English:* The tool port of the editor accepts only connections from this computer and refuses requests from web pages, but it has no password. In theory, another program on the same computer can use it to read or change an open document. Such a change looks like a manual edit and shows no conflict notice. Use the plugin on a single-user computer that you trust.
- AI 在 Word 中删除或移动整个段落、表格时，0.4.0 版本保存的文件可能损坏：拒绝修订后段落顺序错误、段落未被删除，或文件无法打开。原因在 GenOffice 编辑器。本仓库的源码已在 `npm run setup` 时修复此问题；早先编译的编辑器需重新运行一次 `npm run setup`。如果一个内容控件包含多个段落，AI 只能把这些段落一起移动。如果移动的段落或表格含有书签、批注、脚注或尾注、图片、内容控件或分节符，文字和图片会保留，但接受或拒绝这次移动后，可能丢失书签、控件、分节符及其页面设置、图片的替换文字或部分格式。之前的内容在 **历史版本** 中。
  *English:* When the AI deletes or moves whole paragraphs or tables in Word, version 0.4.0 can save a damaged file: the wrong order after you reject the change, a paragraph that is still there, or a file that does not open. The fault is in the GenOffice editor. The source in this repository repairs it during `npm run setup`, so an editor that you built before needs one more `npm run setup`. When one content control holds more than one paragraph, the AI can move these paragraphs only together. When a moved paragraph or table has a bookmark, a comment, a note, a picture, a content control, or the end of a section, the text and the picture stay, but the decision on the move can lose the bookmark, the control, the section end with its page setup, the alternative text of the picture, or a part of the format. The content from before is under **Versions**.
- AI 修改 Excel 后会立即保存，这时公式还没有重新计算。文件中暂存的公式结果可能是上一次的值，直到下一次保存。Excel 打开文件时会重新计算，显示正确的结果；预览或直接读取文件的程序可能看到旧值。
  *English:* After a change by the AI in Excel, the file is saved before the formulas are calculated again. The stored result of a formula can be the previous one until the next save. Excel calculates when it opens the file and shows the right result. A preview, or a program that reads the file directly, can show the old one.
- 打开 Excel 文件后的最初几秒，公式单元格可能显示为空白。
  *English:* Formula cells can be blank for the first seconds after an Excel file opens.
- 在 Mac 上，如果文件属于其他用户或用户组，插件无法原样保留其权限，因此不会保存，并会说明原因。可使用「另存副本」。
  *English:* On a Mac, the plugin does not save a file of another user or group when it cannot keep its access rights, and it says so. You can save a copy.
- 如果 DeepSeek Harness 意外崩溃，编辑器进程可能会继续运行。它不会写入原文件，重新启动电脑即可结束。
  *English:* If DeepSeek Harness crashes, the editor process can keep running. It writes no original file, and a restart of the computer ends it.
- 文本快改每次最多 40 行、4000 字。Excel 限一个不超过 100 个单元格的矩形区域。PPT 限单页最多 40 个文本框，读取结果被截断时会停止写入。
- 不同模型在工具调用、结构化输出和速度方面存在差异。自动化测试使用模拟模型，实际效果取决于你在 DSH 中的选择。

## 许可证

本项目采用 [Apache License 2.0](LICENSE)。
