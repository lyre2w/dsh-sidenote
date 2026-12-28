# 关键联系与影响范围 · dsh-sidenote fork

## 用户原文与明确裁决

- 2026-12-28：本轮需要核对依赖、声明和真实 UI；desktop profile 当前禁用旧包。

---

## Agent 维护记录

- **sidechat 控制器由插件接管，版本必须与宿主匹配。** `src/native.ts` 调用 `claimSidechat` 禁用官方 sidechat 行，再注册同版本官方控制器与 TYPERT；依赖的 sidechat 版本落后宿主时，可能出现投影/协议/UI 不匹配或重复侧聊 UI。证据：`src/ownership.ts`、`src/native.ts`、`cordis.patch.yml`；本轮升级到 `0.4.0-rc.1` 后在真实宿主核对仅一个 active 侧聊 UI。
- **宿主 DOM 标记是经验性契约。** `src/client/host/dom.ts` 使用 `[data-composer-seat]`、`[data-composer-card]`、`[data-conversation-session]`、`[data-chat-flow-kind]`、气泡类名后缀等定位主/侧输入与气泡；0.4 改了工作区环境、正文宽度变量和命令/输入触发提供方。失效条件：宿主改标记/布局时批注 chip、选区裁剪、回流按钮会静默失灵；验证：真实 UI 冒烟。
- **0.4 ChatSnapshot 已移除 `legacy`。** 节点由 `order` 和 `nodes.values()` 暴露，payload 在 `node.data`；`src/client/host/chat.ts` 的适配器必须覆盖 `assistant-step`（settled/running/interrupted）、`tool-call`（running/result）、`context`、命令/压缩/重试/错误节点，并保持缓存身份稳定，否则 transcript/上下文/回流/Submissions 会空或触发 React 快照循环。证据：`tests/e2e` 首次真实 0.4 冒烟报 `Cannot read properties of undefined (reading 'nodes')`，适配后全部通过。
- **`dshSupport` 与两处 `engines`、peer 共同构成安装门禁。** `engines.dsh`、`dsh.engines.dsh`、`peerDependencies.@deepseek-ai/dsh-client-ui-primitives` 和 `dshSupport` 必须表达同一兼容窗口；只改一处会造成安装器/类型/运行时认知不一致。证据：`package.json` 与插件管理器禁用状态。
- **LLM 来源类型是 merge-extensible。** 0.4 官方包对 `@deepseek-ai/dsh-llm/types` 的 `MessageSourceMap` 做模块增强；sidenote 的 `'dsh-sidenote'` 源也应在同一声明入口增强，否则 `createUserMessage` 的类型/运行时契约会漂移。证据：`src/index.ts` 与 DSH 0.4 `dsh-tools`/`dsh-api-session-controller` 类型文件。
- **逐条回应是一次性 + 持久偏好两层状态。** `src/client/annotations/perItem.ts` 的模块级一次性状态可被主/侧聊先发送者消费；`src/client/annotations/send.ts` 在发送尝试结束后复位。改动批注发送链路时不要破坏该复位与 localStorage 键 `dsh-sidenote:per-item:v1`。
- **可见标签 unarchive 由真实可见性门控。** `SideChatPanel` 只在 `visible === true` 时调用 `unarchiveSideSession`；本 fork 不带官方恢复 UI，因此 `lifecycle.ts` 不再因原生 sidechat service 存在而跳过。证据：`tests/sidechat-unarchive.spec.tsx` 与真实 0.4 UI 冒烟（隐藏/折叠不发请求，展开后发一次并清除归档）。
- **desktop profile 已更新但 live 宿主未重启。** 磁盘上依赖指向 `dsh-sidenote-0.8.13-lyre.2.tgz`，`dsh.profile.bundles` 恢复 `dsh-sidenote`，`cordis.patch.yml` 的 `side-chat` 配置保留；原 profile 清单备份在 `E:\DSH\temp\desktop-profile-backup-20261228`。

## 影响范围

- 改 `package.json` 兼容声明：影响安装器门禁、profile 安装、类型检查与打包 metadata。
- 升 sidechat：影响宿主控制器注册、远端 schema、侧聊 tab 与原生会话展示。
- 改 LLM 模块增强路径：仅影响类型声明，不改变 wire 格式；仍须类型检查验证。
- 改客户端 DOM 桥接或 ChatSnapshot 适配：影响批注、回流、侧栏 tab 与上下文投影；必须以真实 0.4 UI 冒烟结论为准。
