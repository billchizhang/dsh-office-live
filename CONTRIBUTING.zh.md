<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# 参与开发

[English](CONTRIBUTING.md)

## 本地测试

插件使用宿主提供的 React 和两项模板处理依赖。单元测试不需要下载编辑器，也不需要模型密钥。

Windows（PowerShell）：

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
```

macOS（终端）：

```sh
npm ci --ignore-scripts
npm test
```

测试不需要模型密钥或编辑器。GitHub 不运行任何测试。合并前，维护者在自己的 Windows x64 电脑和 Apple 芯片 Mac 上，用 Node.js 22.19.0 和 24.x 运行测试，结果写在拉取请求中。

测试覆盖安装卸载、目录边界、会话隔离、选区快改、版本恢复与冲突处理。需测试真实编辑器时先按[安装指南](docs/INSTALL.zh.md)准备运行时，再运行 `npm.cmd run check`（Mac 上为 `npm run check`）。

## 许可与署名

本分支基于 jtliu0416 的 DSH Office Live，采用 Apache License 2.0。提交改动时请遵守：

1. 不要修改 `LICENSE`。
2. 保留 `NOTICE` 中的每一行原有声明及其顺序。本分支的内容只写在最后的本分支部分。
3. 修改原作者的文件时，在文件前 5 行（通常是第一行）用该文件的注释格式加一行：

   ```js
   // Changed in 2026 by the fork billchizhang/dsh-office-live
   ```

4. 若文件不能写注释（如 JSON 或图片），请在 `NOTICE` 的本分支部分单独一行写上它的路径。
5. 分支新增的文件不需要这行说明。翻译原作者的文本时，请在译文开头注明它是译文。
6. 本分支的版权行只涉及本分支的改动。不要改写原作者的提交历史。

提交前运行检查：

```sh
npm run check:licence
```

该检查需要带有完整历史的 Git 克隆。

## 项目规则与规格

项目规则在 [constitution.md](.specify/memory/constitution.md)，各步骤的规格、计划和任务在 [specs](specs/)，均为英文。阅读规则和运行测试不需要其他工具。`/speckit-…` 命令来自 [Spec Kit](https://github.com/github/spec-kit) 1.2.5，它的文件不在本仓库中，需要时请自行安装。

## 文本与语言

用户能看到的每条文本都有英文和中文。提供给模型的文本只需要英文一种。测试名称和代码注释使用英文，测试中的示例内容可以是中文。`host/tools.js` 和 `host/strategy.js` 中的文本目前仍是中文，将在用真实模型测试后改为英文。

| 文本 | 位置 |
| --- | --- |
| 右侧栏 | `client.js` 中的 `texts`，每种语言一块 |
| 宿主端消息和命令行脚本 | `host/texts/en.js`、`host/texts/zh.js` |
| 插件列表中的名称和说明 | `locale/en.json`、`locale/zh.json` |

**添加一条文本**：在每种语言中用同一个键名添加，再在代码中使用这个键。`{file}` 这样的占位值在每种语言中必须相同。单数和复数用 `.one` 和 `.other` 结尾的两个键，中文两者写法相同。

- 右侧栏用 `t('键名')`，数量用 `many('键名', 数量)`。
- 宿主端用 `throw new Fault('键名')`，消息会以发出请求的右侧栏的语言显示。
- 命令行脚本用 `say(language, '键名')`，`language` 来自 `scripts/language.mjs`。设置 `DSH_OFFICE_LANG=en` 或 `zh` 可以指定脚本的语言。

**添加一种语言**：只需添加文本，无需修改函数。

1. 添加 `host/texts/<语言>.js` 和 `locale/<语言>.json`。
2. 在 `client.js` 的 `texts` 中添加一块。
3. 若要用这种语言触发选区快改，在 `client.js` 的 `words` 和 `host/quick.js` 中添加相应的词。

`npm test` 会找到新文件。缺少文本、占位值不同、键名没有使用，或在其他位置出现中文时，`test/texts.test.js` 会失败并指出位置。

## 代码导航

| 入口 | 负责的行为 |
| --- | --- |
| `client.js` | 注册右栏页签、打开文件、处理选区、显示版本与冲突 |
| `host/index.js` | 插件生命周期、本机请求和 DSH 服务注册 |
| `host/strategy.js`、`host/tools.js` | 注册 Office 技能、对话前同步、向模型提供操作 |
| `host/polish.js`、`host/quick.js` | 当前模型的文本处理和 Excel、PPT 选区更新 |
| `host/files.js`、`host/history.js` | 工作区校验、工作副本、写回和历史版本 |
| `host/review.js` | 审阅 AI 的修改：待处理的修改、决定、整批修改之前的副本和开关 |
| `host/slides.js`、`host/deck.js` | PowerPoint 的审阅：比较两份演示文稿、恢复单张幻灯片，并找出 **放弃** 会一并去掉的内容 |
| `host/templates.js` | 本机 Word、PPT 模板导入、占位符和新文件生成 |
| `host/texts.js`、`host/texts/` | 按语言查找宿主端和脚本的文本 |
| `host/platform.js` | Windows 与 macOS 的全部差异 |
| `host/runtime.js` | 启动本机编辑器并通过 MCP 连接运行中的标签页 |
| `scripts/setup.mjs`、`scripts/upstream.json` | 下载固定提交、校验补丁和构建 |
| `scripts/desktop-engine.mjs`、`scripts/dsh-selection.ts` | 适配桌面来源、处理 Word 选区和修订 |
| `scripts/dsh-review-docs.ts`、`scripts/dsh-review-sheets.tsx`、`scripts/dsh-review-slides.tsx` | 审阅在编辑器中的部分：列出修改、保留或放弃、标记 Excel 单元格、在 PowerPoint 中绘制方框。修改后需重新编译并运行 `npm run check:review` |
| `scripts/word-blocks.patch`、`scripts/dsh-block-marks.ts` | 修复 Word 段落、表格删除和移动的修订标记 |
| `scripts/desktop.mjs` | 备份并更新 DSH 桌面配置，管理项目目录联接 |
| `scripts/language.mjs` | 确定命令行脚本的语言 |
| `scripts/package-win.mjs`、`scripts/offline.mjs` | 构建离线发行包，并在本机校验、安装和切换版本 |

## 发布一个版本

本分支的版本是 Git 历史中的一个标签和更新日志中的一个条目。本分支不发布安装包，也不发布已编译的编辑器。

1. 在 `package.json`、`package-lock.json`、`host/runtime.js` 的 `clientInfo`、`README.md`、`docs/INSTALL.md`、`CHANGELOG.md` 以及各文档对应的中文文件中设置版本号。遗漏时 `test/release.test.js` 会指出位置。`docs/OFFLINE.zh.txt` 保留原作者离线包的版本号。
2. 在 Apple 芯片的 Mac 和 Windows x64 电脑上，从全新的克隆运行测试、许可检查、`npm run check`、`npm run check:review` 和 `npm run check:word`。在每台电脑上按[升级和卸载](docs/INSTALL.zh.md#升级和卸载)从之前的版本升级到新版本、回退，再卸载，使用专门制作的测试文档。
3. 在两个 README 的「已测试的版本」表格中写明系统、日期和测试内容。将两个更新日志中的「尚未标记」改为日期。
4. 合并后，由维护者在合并提交上创建标签：`git tag -a v0.5.0 -m "DSH MS Office Editor 0.5.0"`，再运行 `git push origin v0.5.0`。标签不移动也不删除，更正使用下一个版本号。

## 原作者的离线包

以下是原作者制作 Windows x64 离线包的步骤。本分支不发布安装包。

1. 在干净的 Windows x64 构建环境中按安装指南执行 `npm.cmd run setup`，确认上游版本和本次插件版本号。
2. 执行 `npm.cmd test`、`npm.cmd run check` 和 `npm.cmd run package:win`。打包脚本会为原生组件重映射构建路径，收集第三方许可并生成逐文件校验清单。首次编译可能需要下载 Rust 依赖。
3. 检查 `dist` 里的 ZIP 和 SHA-256。将 ZIP 解压到项目外的干净目录，使用临时 DSH 配置验证安装、重复安装、打开三种测试文件、保存及卸载。发布前核对包内没有密钥、用户路径、日志或测试文档。
4. 为已测试的提交创建版本标签，并在 GitHub Releases 上传 ZIP 和同名的 `.sha256`。记录配套编辑器提交号和 DSH 兼容版本，更新下载链接。不要用同名文件替换已发布的版本。

## 修改上游版本

更新编辑器版本时，请在 [scripts/upstream.json](scripts/upstream.json) 中核对提交号、补丁顺序、Git blob ID 和 SHA-256。在空目录测试 `npm.cmd run setup -- --prepare-only`，再执行完整编译。之后运行 `npm.cmd run check:word`，确认 Word 段落的删除和移动仍可正确接受和拒绝，并运行 `npm.cmd run check:review`，用示例文件在真实编辑器中检查审阅功能；如果 GenOffice 已自行修复此问题，请删除 `scripts/word-blocks.patch`。不要手工改动用户的 DSH 安装文件。

## 提交前检查

- 用合成文档验证 Word 修订、Excel 公式保护以及 PPT 目标元素定位。测试一次外部改动和一次版本回退。
- 如果修改了桌面接口，请说明使用的 DSH 版本和平台。区分真实模型、模拟模型与直接调用编辑工具的测试结果。
- 保持 `.local/`、编辑器源码及二进制文件、真实文档和密钥在仓库之外。截图请只使用无敏感信息的测试数据。
- 提交问题时附最短复现步骤和预期结果。涉及隐私或安全问题时，请先移除凭据、路径和文档原文。
