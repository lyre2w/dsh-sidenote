# dsh-sidenote 0.8.13-lyre.2 — 本地 fork 说明

> 基线：上游 `dsh-sidenote` **v0.8.13**（tag `v0.8.13` = `6a99d9a`；npm 0.8.13，2026-12-14 发布；作者 gyixuan；MIT；<https://github.com/g-yixuan/dsh-sidenote>）。
> 本 fork：<https://github.com/lyre2w/dsh-sidenote>，当前分支 `local/v0.8.13-lyre.2`。
> 更新：2026-12-28。

这是一个**非官方本地 fork**：只保留本机使用偏好、侧栏冲突修复与 DSH 0.4 适配，其余功能跟随上游。MIT 许可与原作者归属保留。fork 基于 tag `v0.8.13`，不含上游 `v0.8.13` 之后的提交。

## 适配的宿主

| 宿主 | 状态 |
|---|---|
| DSH 0.4.0-rc.1（本机，Windows，Web 宿主） | 本 fork 已完成打包安装与真实 UI 冒烟，见文末「验证」 |
| DSH 0.4.x 其他版本 | 沿用声明范围，未逐一验证 |
| DSH 0.3.x | 不在 `lyre.2` 安装窗口；请固定上游 `dsh-sidenote@0.8.13` 或本 fork 的 `v0.8.13-lyre.1` |
| DSH 0.2.x | 不支持（上游 0.8.12 及更早版本支持） |

`engines.dsh`、`dsh.engines.dsh` 与 UI primitives peer 均为 `>=0.4.0-0 <0.5.0-0`；`dshSupport` 为 `series: "0.4"`、`verified: ["0.4.0-rc.1"]`。

## 0.8.13-lyre.1 → 0.8.13-lyre.2 适配内容

1. **元数据与依赖**
   - `version` → `0.8.13-lyre.2`。
   - `engines.dsh` 与 `dsh.engines.dsh` → `>=0.4.0-0 <0.5.0-0`；`dshSupport.series` → `"0.4"`，`verified` → `["0.4.0-rc.1"]`。
   - `@deepseek-ai/dsh-client-ui-sidechat` → `0.4.0-rc.1`；`peerDependencies.@deepseek-ai/dsh-client-ui-primitives` → `>=0.4.0-0 <0.5.0-0`。
   - devDependencies 对齐 0.4.0-rc.1（cordis `~4.3.0`、schemastery `~3.21.0`、primitives / llm / tools / api-remotes 等），并补齐运行时测试依赖。
2. **0.4 模块入口与类型**
   - 运行时从 `@deepseek-ai/dsh-llm` 导入 `createUserMessage`；模块增强改到 `@deepseek-ai/dsh-llm/types` 的 `MessageSourceMap`。
   - `dsh-client-ui-primitives` 的值导入改到 `/client`（0.4 根入口仅导出 `apply()`）；tsdown 客户端 external 同步改为 `/client`。
   - host bundle 将 `@deepseek-ai/dsh-llm` 设为 external，避免把宿主运行时打进插件并引入未解析的 `@deepseek-ai/dsh-error`。
3. **0.4 ChatSnapshot 适配**
   - DSH 0.4 移除 `ChatSnapshot.legacy`，Chat 节点改由 `order` + `nodes.values()` 暴露，节点 payload 位于 `node.data`。
   - `src/client/host/chat.ts` 新增 ChatSnapshot 到旧投影的缓存适配器：按 `order` 展平 user / steering / context / assistant-step / tool-call / command / manual-compaction / compaction / model-retry / turn-error / turn-max-tokens，并合成 `partial` 与 `runningCalls`；旧 `legacy` 宿主路径保留兼容。
   - `NativeUserContext.tsx` 的注入回流前缀改用统一节点读取；`NativeConversation.tsx` 的逐条回流动作改用 `legacyChatOf`；`completedReplySeqsOf` 直接读取 0.4 timeline/assistant-step。
   - `SavedConversation` / `HistoryView` / 主线上下文继续消费稳定的一份 legacy 投影，避免 `useSyncExternalStore` 快照身份抖动。
4. **可见标签 unarchive**
   - fork 接管了官方 sidechat UI，0.4 原生路径不再有官方面板替侧聊取消归档。`unarchiveSideSession` 去掉 `sidechatOf(ctx)` 早退，仍由 `SideChatPanel` 仅在 `visible === true` 时调用：隐藏/后台标签不触发，切到可见标签幂等取消归档并恢复显示。
5. **测试与构建**
   - `tests/support/primitives-client.tsx` 为 Vitest 提供 primitives React 替身；`tests/setup.ts` 固定 `navigator.language` 为 `en-US`，避免本机中文 locale 造成英文断言误报。
   - `tests/compatibility-window.spec.ts` 更新为 0.4 窗口；读取 CI YAML 前统一 CRLF；`tests/icons.spec.ts` 改为核对 0.4 primitives 的图标声明。
   - `scripts/check-arch.mjs` 修复 Windows 路径问题（`fileURLToPath` + 反斜杠归一化），可本机直接运行。
   - `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude`、`scripts/e2e-desktop.sh`、`scripts/desktop-hosts.mjs` 与双语文档中的宿主版本引用同步到 0.4。

## 延续自 lyre.1 的本地差异

### 1) 「逐条回应」批注开关

- `src/client/annotations/perItem.ts`：持久偏好存 `localStorage['dsh-sidenote:per-item:v1']`（`'1'` 开，缺省/非法/不可用按关）；`Alt+Enter` 仅武装下一次发送尝试，发送结束（成功或失败）后复位，不写持久偏好。
- `src/client/annotations/format.ts`：仅当**聊天批注**（不含文档引用、回流）≥ 2 条且请求逐条时，在 `<guidance>` 末尾追加逐条提示；其他情况与上游一致。
- `src/client/annotations/chip.tsx`：≥ 2 条聊天批注时显示「逐条回应」开关（`aria-pressed`），点击持久化；`Alt+Enter` 监听捕获阶段只记录一次性覆盖，不拦截宿主事件。
- `src/client/annotations/send.ts`：提交时传入「一次性覆盖 || 持久偏好」，并在 `finally` 复位一次性状态。

### 2) 会话列表过滤默认关闭

- `src/settings.ts` 新增 `hideSideSessions`，默认 `false`；`src/client/preferences.ts`、`src/client/settings.tsx` 提供开关。
- 默认关闭时不注册列表过滤器、不替换 `sidebar.workspaces`、不写旧隐藏名单，并清理旧浏览器键。
- 开启后保留上游 legacy/native 过滤逻辑；原生 DSH 0.4 的侧聊仍由宿主按 `origin: side` 隐藏，保存副本才进入常规列表。

### 3) 可见标签 unarchive

- `SideChatPanel` 把 `unarchiveSideSession` 从 retain effect 拆为独立可见性 effect；`tests/sidechat-unarchive.spec.tsx` 覆盖不可见不调用、可见调用，以及原生 sidechat service 已绑定时同样生效。
- 真实 UI 冒烟中归档侧聊后折叠右栏不触发 unarchive；重新展开右栏、标签可见时发出一次 `workspace/unarchiveSession`，归档集合清除且面板内容恢复可见。

### 4) 元数据

- 本 fork 仅本地打包安装，未发布 npm；`files` 包含 `FORK-NOTES.md`。

## 构建与安装

```powershell
# 在 fork 仓库根目录（宿主要求 Node ^24.22.3 || >=26.13.1）
pnpm install
pnpm typecheck
pnpm build
pnpm check:arch
pnpm pack          # 产出 dsh-sidenote-0.8.13-lyre.2.tgz

# 安装到指定 profile（profile 名按需替换；不要在未备份的日常 profile 上试用）
dsh plugin --profile <name> add "file:<绝对路径>\dsh-sidenote-0.8.13-lyre.2.tgz"
```

安装后需重启宿主或由插件管理器热应用；不兼容更新可用 `pnpm test:compat` 验证拒绝与回滚。

## 验证（2026-12-28，Windows，DSH CLI 0.4.0-rc.1）

- `pnpm check:arch`：通过（2 条非阻断预算警告：`src/client/locales.ts`、`tests/e2e/annotations.e2e.ts`）。
- `pnpm typecheck`：通过。
- `pnpm build`：通过；`lib/index.js` 43.96 KB（external：sidechat / dsh-llm），`lib/client.js` 472.19 KB（require primitives `/client`）。
- 单测：排除 `tests/e2e-cleanup.spec.ts` 后 49 files / 628 tests 全部通过。完整 `pnpm test` 仅该文件 3 个依赖 bash 时序的用例在 Windows Git Bash 下 5000ms 超时，其余 628 通过；属于本机环境依赖，不是本轮改动引入。
- 真实 0.4.0-rc.1 宿主（隔离 scratch `DSH_HOME`、官方 `dsh plugin --profile web add` 安装 `@deepseek-ai/dsh-client-ui-sidechat@0.4.0-rc.1` 与本 tgz；Edge headless Playwright；controlled-model fixture）：
  - `onboarding.e2e.ts` + `mount-direct.e2e.ts` + `core.e2e.ts`：12 passed（真实 fork、继承历史、主/侧输入框、侧聊发送隔离、多轮上下文与回流）。
  - `annotations.e2e.ts`：14 passed、1 skipped（真实账号 Flash 用例跳过；覆盖批注编辑/持久化/发送、图片、发送气泡 chip、编号重置）。
  - `reply-defaults.e2e.ts`：1 passed、1 skipped（跨真实宿主重启保留默认选项）。
  - `side-selection.e2e.ts`：4 passed；`multiple.e2e.ts`：3 passed、1 skipped；`recovery.e2e.ts`：3 passed、1 skipped；`visibility.e2e.ts`：2 passed。
  - fork 专项真实 UI 冒烟（临时脚本，未入库；证据在 `test-results/lyre-*.{png,json}`）：逐条回应开关持久化/重载后保持/关闭后写入 `'0'`；`Alt+Enter` 不提前发送、仅下一次发送带逐条提示且不写 localStorage；归档侧聊折叠右栏不 unarchive、展开可见后发出一次 `unarchiveSession` 并恢复显示。3 passed。
- runtime inventory：`dsh-sidenote` 为 `0.8.13-lyre.2`、来源 `active-client-bundle`、client 摘要与仓库构建 `lib/client.js` 一致；没有额外的官方 sidechat active client bundle。

### 未覆盖/已知限制

- 真实模型 lane（官方 Flash / 账号模型）与对应跳过用例未运行；默认使用 controlled-model fixture 验证协议与 UI。
- 未重启本机正在运行的 desktop 宿主；desktop profile 仅更新磁盘配置并用 CLI 核验，生效需用户下次重启桌面端。
- 未运行 macOS Desktop E2E（脚本要求 macOS arm64），未验证 Linux、Windows 桌面打包端或 0.4.x 其它版本。
- 未运行上游全部 30 个 E2E 文件；本轮运行上述核心与 fork 专项用例。
- fork 接管官方 sidechat UI；上游 0.4 官方侧边对话面板中的归档/恢复菜单不在此 fork 中提供，恢复依赖宿主归档状态与可见标签自愈。
