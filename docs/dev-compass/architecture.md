# 产品架构与初衷 · dsh-sidenote

## 用户原文与明确裁决

- 2026-12-28：需要把本地 fork 适配到 DSH 0.4（至少处理声明范围、sidechat 依赖和 LLM 类型映射），重建打包、更新 desktop profile 并做真实 UI 冒烟。

---

## Agent 维护记录

### 当前架构

- 插件包同一份 `package.json` 同时提供宿主半包与浏览器客户端；`dsh.bundle.patch` 在宿主装载时插入 `side-chat`（`dsh-sidenote`）一行。
- 宿主半包：`src/native.ts` 通过 `claimSidechat` 接管官方 sidechat 行，注册 sidechat 的 TYPERT 与控制器，再应用 `src/index.ts`。`src/index.ts` 注册 `sessionProjections`、`settings` 和 `/sidenote/reflow`（动态 `ctx.inject`，缺少服务时降级）。
- 浏览器客户端：`src/client/host/native.ts` 挂载 sidechat 的远端 schema，在 `remote.sidechat` 可用后绑定服务并应用 UI；`src/client/host/` 收敛宿主差异，`sidechat/` 与 `annotate/` 保持独立。
- 数据流：侧聊由官方 sidechat 服务经 `sessionController.forkSession` 分叉；批注由客户端 React 槽位与 DOM 桥接进入原生输入/发送链路；回流客户端优先调用宿主路由，父会话 live agent 不在时走客户端搭车回落。
- DSH 0.4 适配层：`src/client/host/chat.ts` 把 0.4 `ChatSnapshot`（`order` + `nodes.values()`，payload 在 `node.data`）按需展平并缓存为旧的 `ConversationSnapshot` 投影（`legacyChatOf`/`chatNodesOf`）；`NativeUserContext`、`NativeConversation`、`SavedConversation`、`useMainContext`、`submission` 仍消费稳定投影；旧 `legacy` 宿主路径保留。
- 可见性自愈：本 fork 自带侧聊 UI，`SideChatPanel` 仅在标签 `visible === true` 时调用 `unarchiveSideSession`；`lifecycle.ts` 不再因 `sidechatOf(ctx)` 早退，隐藏/后台标签不触发，可见时幂等取消归档并恢复显示。
- 上游权威事实：DOM 标记与槽位是宿主内部契约（无公开替代 API），版本变化需用真实 UI 冒烟确认。

### 设计原则

- 复用宿主已有能力，不复制侧聊控制器或输入框。正例：`src/native.ts` 注册官方 `SidechatController` 并接管行；反例：在插件内另写一套 fork/发送状态机。失效边界：官方控制器导出或依赖结构发生破坏性变更时。
- 兼容差异留在宿主边界目录（`src/client/host/`、宿主入口），不扩散到批注与侧聊业务。正例：`native.ts`/`contracts.ts`/`chat.ts` 收敛接口；反例：在 `sidechat/` 内直接依赖具体宿主版本分支。
- 最小兼容改动：只改版本声明、依赖、明确需要的源码映射与兼容适配，不在适配 PR 里顺带重构。依据：仓库 AGENTS.md 与本轮范围。
- 兼容声明必须与验证一致：`engines`、`dsh.engines`、peer、`dshSupport` 同时描述同一宿主窗口；真实 UI 未覆盖的宿主版本不写入 `verified`。
