# Bug 记录 · dsh-sidenote fork

## 用户原文与明确裁决

- 2026-12-28：desktop profile 仍指向旧 tgz 且包被禁用；fork 0.8.13-lyre.1 需要适配 DSH 0.4 后才能重装启用。

---

## Agent 维护记录

### BUG-001 · DSH 0.4 门禁拒绝旧 fork

- 条件：DSH 0.4.0-rc.1 宿主加载 `dsh-sidenote@0.8.13-lyre.1`。
- 实际表现（已核实元数据）：包声明只允许 `>=0.3.0-0 <0.4.0-0`；sidechat 依赖仍为 `0.3.0-rc.1`；`dshSupport` 仍为 0.3；LLM 类型增强指向 `/message`。无法作为 0.4 兼容包安装启用。
- 预期：fork 新版本声明 0.4 范围、依赖 `@deepseek-ai/dsh-client-ui-sidechat@0.4.0-rc.1`、满足 0.4 类型系统，并在真实 0.4 UI 验证。
- 状态：已修复（`local/v0.8.13-lyre.2`）。证据：`package.json`；`pnpm typecheck/build/check:arch` 通过；真实 DSH 0.4.0-rc.1 宿主安装并运行 E2E。

### BUG-002 · desktop profile 包版本漂移且被禁用

- 条件：本机 `C:/Users/lyre/.dsh/profiles/desktop`。
- 实际表现（已核实）：`package.json` 依赖与 `pnpm-lock.yaml` 指向 `dsh-sidenote-0.8.13-lyre.1.tgz`；`dsh.profile.bundles` 缺少 `dsh-sidenote`；`cordis.patch.yml` 的 `side-chat` 配置仍在。
- 预期：依赖指向新打包的 `0.8.13-lyre.2` tgz，bundle 重新启用，配置行保留。
- 状态：已修复并核验（磁盘配置/锁文件/node_modules 已更新为 lyre.2；live desktop 宿主保持运行，重启后生效）。证据：desktop profile 清单、`pnpm install` 仅更新 sidechat/sidenote 子树、CLI `--dump-config` 核验。

### BUG-003 · 0.4 Chat 移除 legacy 导致侧聊空白与插件槽崩溃

- 条件：DSH 0.4.0-rc.1，真实 UI 打开侧聊。
- 实际表现：侧聊内部无历史，主上下文区域空；浏览器 console 报 `slot entry crashed in 'conversation.chat.node': TypeError: Cannot read properties of undefined (reading 'nodes')`。
- 根因：`NativeUserContext` / `chatSourceOf` / 逐条回流动作仍读 `state.legacy.nodes`。
- 修复：`src/client/host/chat.ts` 适配 0.4 ChatSnapshot，并在 `NativeUserContext.tsx`、`NativeConversation.tsx` 使用稳定投影。
- 状态：已修复。证据：`onboarding + mount-direct + core` 12 passed；`annotations` 14 passed/1 skipped；`side-selection` 4 passed；真实侧聊历史/回流/批注可见。

### BUG-004 · 原生路径不恢复已归档侧聊

- 条件：本 fork 接管官方 sidechat UI 后，侧聊子会话被归档，用户重新切到其可见标签。
- 实际表现：`unarchiveSideSession` 因 `sidechatOf(ctx)` 存在直接早退；真实 UI 中折叠再展开右栏不会发出 `unarchiveSession`，归档集合保留。
- 预期：隐藏标签不调用；可见标签幂等取消归档并恢复显示。
- 修复：移除早退，保留 `SideChatPanel` 的 `visible === true` 门控；补充原生服务绑定下的单测与真实 UI 冒烟。
- 状态：已修复。证据：`tests/sidechat-unarchive.spec.tsx`（legacy/native 各一例）；真实 UI 折叠期无请求、展开后恰好一次请求并清除归档，面板恢复可见。
