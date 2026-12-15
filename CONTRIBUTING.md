# 参与开发

## 本地测试

插件本身使用 Node.js 内置模块和宿主提供的 React。克隆仓库后可以直接运行测试，不需要下载编辑器，也不需要模型密钥。

```powershell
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
| `host/runtime.js` | 启动本机编辑器并通过 MCP 连接运行中的标签页 |
| `scripts/setup.mjs`、`scripts/upstream.json` | 下载固定提交、校验补丁和构建 |
| `scripts/desktop-engine.mjs`、`scripts/dsh-selection.ts` | 适配桌面来源、处理 Word 选区和修订 |
| `scripts/desktop.mjs` | 备份并更新 DSH 桌面配置，管理项目目录联接 |

## 修改上游版本

上游固定在 [GenOffice 提交](https://github.com/genspark-ai/genoffice/commit/2a1735db2d38ed5220acab51a2d4e890f4ff9d65) 与 [KnowWork 补丁目录](https://github.com/knowflow-ai/KnowWork/tree/d08a4f91a9463d209fe786605b2bff55b5b23f5c/deploy/docker/office/patches)。更新时核对 KnowWork 的 `UPSTREAM`、补丁顺序、Git blob ID 和 SHA-256。在空目录测试 `npm.cmd run setup -- --prepare-only`，再执行完整编译。不要手工改动用户的 DSH 安装文件。

## 提交前检查

- 用合成文档验证 Word 修订、Excel 公式保护以及 PPT 目标元素定位。测试一次外部改动和一次版本回退。
- 如果修改了桌面接口，请说明使用的 DSH 版本和平台。区分真实模型、模拟模型与直接调用编辑工具的测试结果。
- 保持 `.local/`、编辑器源码及二进制文件、真实文档和密钥在仓库之外。截图请只使用无敏感信息的测试数据。
- 提交问题时附最短复现步骤和预期结果。涉及隐私或安全问题时，请先移除凭据、路径和文档原文。
