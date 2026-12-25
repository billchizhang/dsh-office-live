<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# 更新日志

[English](CHANGELOG.md)

**0.4.0 及更早的版本是原作者 jtliu0416 的作品，名为 DSH Office Live。从 0.5.0 起是分支 billchizhang/dsh-office-live 的作品，名为 DSH MS Office Editor。**

## v0.5.0 · 2026-12-25

本分支的第一个版本，只提供源代码，没有安装包。安装或从旧版本升级请参阅[安装指南](docs/INSTALL.zh.md#升级和卸载)。

### 改动

- **在 Word、Excel 和 PowerPoint 中审阅 AI 的修改**：AI 的修改先进入工作副本，右侧栏列出所有修改，由你逐处保留或放弃。处理完最后一处后才写入原文件。右侧栏有开关可以关闭此功能。见[审阅 AI 的修改](README.zh.md#审阅-ai-的修改)。
- **支持 Apple 芯片的 Mac**：插件和编辑器可以在 Mac 上编译和运行。保存后的文件会保留访问权限和「访达」标签。
- **在 Windows 上保留访问权限**：保存后的文件会保留原有的访问权限，例如仅限你本人打开的文件。0.4.0 版本会改用所在文件夹的权限。你只有读取权限的文件不会被修改。
- **中文和英文**：右侧栏、提示和命令跟随 DSH 或系统的语言。文档也有两种语言。
- **修复 Word 问题**：删除或移动的段落和表格可以正常接受或拒绝。0.4.0 版本在这种情况下保存的文件可能损坏。原因在 GenOffice，编译时会修复。
- **新的公开名称**：DSH MS Office Editor。内部名称 `dsh-office-live` 不变，原有的设置、历史版本和模板仍可使用。
- **接入桌面端**：如果已接入另一个文件夹，`npm run desktop` 会说明它的位置和移除方法。

### 版本

| 部分 | 版本 |
| --- | --- |
| GenOffice | 提交 `2a1735db2d38ed5220acab51a2d4e890f4ff9d65`，与 0.4.0 相同，使用同样的五个补丁，以及 [NOTICE](NOTICE) 中列出的改动 |
| DeepSeek Harness | 0.3.0-rc.4，已在 Mac 和 Windows 上使用真实模型 DeepSeek-V4.1-Flash 测试。0.3.0-rc.5，已在 Windows 上使用同一模型测试 |
| macOS | 27.2.1（Apple 芯片）。保存后的文件已在 Microsoft Word 和 Excel 16.118 以及 PowerPoint 16.115.3 中打开 |
| Windows x64 | Windows 11 家庭版 26H2（10.0.26300）。保存后的文件已在 Microsoft 365 16.0.20625 中打开 |

测试内容见[已测试的版本](README.zh.md#已测试的版本)。

### 已知限制

- 0.5.0 之前的版本没有审阅功能。回退前请先处理完未完成的审阅。
- 编辑器的工具端口没有设置密码。
- 在 PowerPoint 中，只能保留或放弃 AI 的一整步操作，不能逐个元素决定。
- AI 用命令或脚本所做的修改不在审阅范围内。

全部限制见 [README](README.zh.md#已知限制)。

## v0.4.0 · 2026-12-18

[下载 Windows x64 离线包](https://github.com/jtliu0416/dsh-office-live/releases/download/v0.4.0/DSH-Office-Live-v0.4.0-win-x64.zip) · [比较 v0.3.1 与 v0.4.0](https://github.com/jtliu0416/dsh-office-live/compare/v0.3.1...v0.4.0)

### 修复桌面插件启动

- 解决了桌面宿主启动项缺失时，安装器误报「未找到桌面配置」的问题。在 DSH Desktop 0.3.0-rc.4 上验证了重新启用和打开演示文稿。
- 对仍保留桌面标识和基础组件的配置，安装或重新安装时会先备份，再补齐缺失的桌面宿主和 Office 启动项。保留其他插件及加载顺序，不重复注册。
- 自检会区分「桌面配置不存在」「桌面宿主启动项缺失」和「Office 尚未启用」。需要修复时，请完全退出 DSH 后重新运行新版安装器。

### 新增 Word 和 PPT 本机模板库

- 在右栏 **Office → 从模板新建** 批量导入 `.docx`、`.dotx`、`.pptx` 或 `.potx`，每份最多 32 MB。填写 `{{项目名称}}` 等字段后可创建并打开副本。
- 新增 `office_template` 对话工具，可列出模板、查看字段和可替换段落、按要求生成新文档。没有占位符的范文也能按段落编号替换普通文字。
- 生成文件只写入当前工作区，保留模板原件，遇到同名文件会提示改名。模板跨工作区共享，离线包不包含用户模板。使用模型查看模板时，相关文字可能发送给当前模型服务。

### 升级提示

- **离线版**　从 v0.3.1 升级无需卸载。保存文件，完全退出 DSH，解压新版 ZIP 并双击 `install.cmd`。若需回退，在旧版本目录重新运行 `install.cmd`。
- **源码版**　更新代码后运行 `npm.cmd ci --ignore-scripts` 安装新增模板依赖，再按[安装指南](docs/INSTALL.zh.md#升级和卸载)检查和注册。
- 编辑器仍使用原先锁定的 GenOffice 提交和 Electron 43.8.10，无需单独升级编辑器。程序版本切换不会恢复或覆盖工作区文件。

## v0.3.1 · 2026-12-15

[查看发布记录](https://github.com/jtliu0416/dsh-office-live/releases/tag/v0.3.1)

- 首次提供包含编译好编辑器的 Windows x64 离线包，安装时无需本地编译。
- 增加逐文件校验、编辑器自检及版本目录切换，支持卸载与回退。
