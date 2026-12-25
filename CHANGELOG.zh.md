<!-- Changed in 2026 by the fork billchizhang/dsh-office-live -->
# 更新日志

[English](CHANGELOG.md)

以下两个版本均由原作者 jtliu0416 发布。本分支尚未发布自己的版本。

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
