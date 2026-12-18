# 参与开发

## 本地测试

插件使用宿主提供的 React 和两项模板处理依赖。单元测试不需要下载编辑器，也不需要模型密钥。

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
```

测试覆盖安装卸载、目录边界、会话隔离、选区快改、版本恢复与冲突处理。需测试真实编辑器时先按[安装指南](docs/INSTALL.md)准备运行时，再运行 `npm.cmd run check`。

## 代码导航

| 入口 | 负责的行为 |
| --- | --- |
| `client.js` | 注册右栏页签、打开文件、处理选区、显示版本与冲突 |
| `host/index.js` | 插件生命周期、本机请求和 DSH 服务注册 |
| `host/strategy.js`、`host/tools.js` | 注册 Office 技能、对话前同步、向模型提供操作 |
| `host/polish.js`、`host/quick.js` | 当前模型的文本处理和 Excel、PPT 选区更新 |
| `host/files.js`、`host/history.js` | 工作区校验、工作副本、写回和历史版本 |
| `host/templates.js` | 本机 Word、PPT 模板导入、占位符和新文件生成 |
| `host/runtime.js` | 启动本机编辑器并通过 MCP 连接运行中的标签页 |
| `scripts/setup.mjs`、`scripts/upstream.json` | 下载固定提交、校验补丁和构建 |
| `scripts/desktop-engine.mjs`、`scripts/dsh-selection.ts` | 适配桌面来源、处理 Word 选区和修订 |
| `scripts/desktop.mjs` | 备份并更新 DSH 桌面配置，管理项目目录联接 |
| `scripts/package-win.mjs`、`scripts/offline.mjs` | 构建离线发行包，并在本机校验、安装和切换版本 |

## Windows x64 发布

1. 在干净的 Windows x64 构建环境中按安装指南执行 `npm.cmd run setup`，确认上游版本和本次插件版本号。
2. 执行 `npm.cmd test`、`npm.cmd run check` 和 `npm.cmd run package:win`。打包脚本会为原生组件重映射构建路径，收集第三方许可并生成逐文件校验清单。首次编译可能需要下载 Rust 依赖。
3. 检查 `dist` 里的 ZIP 和 SHA-256。将 ZIP 解压到项目外的干净目录，使用临时 DSH 配置验证安装、重复安装、打开三种测试文件、保存及卸载。发布前核对包内没有密钥、用户路径、日志或测试文档。
4. 为已测试的提交创建版本标签，并在 GitHub Releases 上传 ZIP 和同名的 `.sha256`。记录配套编辑器提交号和 DSH 兼容版本，更新下载链接。不要用同名文件替换已发布的版本。

## 修改上游版本

更新编辑器版本时，请在 [scripts/upstream.json](scripts/upstream.json) 中核对提交号、补丁顺序、Git blob ID 和 SHA-256。在空目录测试 `npm.cmd run setup -- --prepare-only`，再执行完整编译。不要手工改动用户的 DSH 安装文件。

## 提交前检查

- 用合成文档验证 Word 修订、Excel 公式保护以及 PPT 目标元素定位。测试一次外部改动和一次版本回退。
- 如果修改了桌面接口，请说明使用的 DSH 版本和平台。区分真实模型、模拟模型与直接调用编辑工具的测试结果。
- 保持 `.local/`、编辑器源码及二进制文件、真实文档和密钥在仓库之外。截图请只使用无敏感信息的测试数据。
- 提交问题时附最短复现步骤和预期结果。涉及隐私或安全问题时，请先移除凭据、路径和文档原文。
