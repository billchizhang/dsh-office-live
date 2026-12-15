# DSH Office Live

在 [DeepSeek Harness](https://deepseek.com/harness) 桌面端的右侧栏打开 Word、Excel 和 PowerPoint。你可以手动编辑，也可以让左侧对话中的 AI 修改同一份文件。Word 的 AI 修改会标记为 `DSH (AI)`，方便在「审阅」中逐条接受或拒绝。

**Windows x64** · **DSH Desktop 0.3.0-rc.2** · **插件 v0.3.1** · [Apache-2.0](LICENSE)

[安装与排错](docs/INSTALL.md) · [升级和卸载](docs/INSTALL.md#升级和卸载) · [开发与测试](CONTRIBUTING.md) · [报告问题](https://github.com/jtliu0416/dsh-office-live/issues)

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

**[下载 Windows x64 安装包](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.3.1/DSH-Office-Live-v0.3.1-win-x64.zip)** · [发布记录与 SHA-256](https://github.com/jtliu0416/dsh-office-live/releases/latest)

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
| 系统 | Windows x64，使用可写、较短的英文目录 |
| DeepSeek Harness | 已验证 [Desktop 0.3.0-rc.2](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.2)。其他版本尚未确认，暂未确定更低的兼容下限 |
| Node.js 与 npm | 推荐 Node.js 24 LTS、npm 11。插件声明支持 Node.js 22.19+ 的 22.x 或 24+，构建需要 npm 10+ |
| 编译环境 | Git、Rust stable MSVC、Visual Studio 2022 Build Tools 的「使用 C++ 的桌面开发」及 Windows SDK |

先启动一次 DSH 桌面应用，保存工作后从应用菜单完全退出。在 PowerShell 中执行以下命令。首次构建需要下载依赖并占用数 GB 磁盘空间。

```powershell
git clone https://github.com/jtliu0416/dsh-office-live.git
Set-Location dsh-office-live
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

## 保存与隐私

- **修改会写回工作区原件。** 手动保存、编辑器自动保存、快改和 Office 编辑工具都可能触发写回。建议先用副本测试复杂排版、嵌入对象或公式。
- 文件被外部程序修改时，未编辑的前台文档会自动刷新。有本地改动时可选择 **另存副本**、**保留我的版本** 或 **载入磁盘版本**。插件不会自动合并两边内容。
- 每个会话的每份文件最多保留 20 个不同历史版本。工作副本和历史版本在本机以未单独加密的文件保存。卸载插件会保留这些数据。详见[存储位置和清理](docs/INSTALL.md#存储位置和清理)。
- 模型快改会把选区文字和修改要求发送给当前模型。对话模式还可能包含已打开的文件路径和模型调用工具读取的内容。处理敏感文件前，请确认模型服务符合你的数据使用要求。
- 适用于可信的单用户电脑。编辑器和工具服务仅供本机使用，请勿对外转发端口。插件仍受 DSH 的工具权限与模型配置影响。

## 已知限制

- 当前支持本地工作区中的现有 `.docx`、`.xlsx`、`.pptx`。不提供旧版二进制格式、宏、跨设备协同或多人权限隔离的兼容保证。
- 文本快改每次最多 40 行、4000 字。Excel 限一个不超过 100 个单元格的矩形区域。PPT 限单页最多 40 个文本框，读取结果被截断时会停止写入。
- 不同模型在工具调用、结构化输出和速度方面存在差异。自动化测试使用模拟模型，实际效果取决于你在 DSH 中的选择。

## 许可证

本项目采用 [Apache License 2.0](LICENSE)。
