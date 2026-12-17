# dsh-sidenote 0.8.13-lyre.1 — 本地 fork 说明

> 基线：上游 `dsh-sidenote` **v0.8.13**（tag `v0.8.13` = `6a99d9a`；npm 0.8.13，2026-12-14 发布；作者 gyixuan；MIT；<https://github.com/g-yixuan/dsh-sidenote>）。
> 本 fork：<https://github.com/lyre2w/dsh-sidenote>，工作分支 `local/v0.8.13-lyre.1`。
> 更新：2026-12-17。

这是一个**非官方本地 fork**：只保留本机使用偏好与侧栏冲突修复，其余功能跟随上游。MIT 许可与原作者归属保留。
fork 基于 tag `v0.8.13`，**不含**上游 `main` 在 0.8.13 之后的提交 `ed0cfce`（它只适配 DSH NEXT 2.0.26-next 内置的 `0.2.3-alpha.4`，对 0.3.0-rc.2 无影响；npm 0.8.13 也不包含它）。
上游 0.8.9 → 0.8.13 的大改（DSH 0.3 原生侧聊、`@deepseek-ai/dsh-client-ui-sidechat` 等）全部继承，本 fork 不重新实现。

## 适配的宿主

| 宿主 | 状态 |
|---|---|
| DSH 0.3.0-rc.2（本机，Node v24.22.3） | 本 fork 实测范围见文末「验证」 |
| DSH 0.3.x 其他版本 | 沿用上游声明；上游完整 Web 验收基线为 `0.3.0-rc.1`，`0.3.0-alpha.1` 通过基础检查 |
| DSH 0.2.x | 不支持；上游 0.8.13 起仅支持 0.3.x（0.2.2 请用上游 `0.8.12`） |

`engines.dsh` 与 `dsh.engines.dsh` 保持上游范围 `>=0.3.0-0 <0.4.0-0`，未再放宽；`dshSupport.verified` 保持上游 `["0.3.0-rc.1"]`（本机只做冒烟，不冒充完整验收证据）。

## 与上游 0.8.13 的差异

### 1) 「逐条回应」批注开关（移植自本机 0.8.9-lyre.1，落入 TS 源）

- `src/client/annotations/perItem.ts`（新增）：偏好与一次性状态；localStorage key `dsh-sidenote:per-item:v1`（`'1'` 开，缺省/非法/Storage 不可用均按关）。
- `src/client/annotations/format.ts`：`buildProtocolBlock(items, reflows, { perItem })`；仅当**聊天批注**（不含文档引用、回流）≥ 2 条且请求逐条时，在 `<guidance>` 末尾追加 `perItemHint`；协议仍为 `sidenote-context version="4"`，未请求或 ≤1 条时输出与上游逐字节一致。
- `src/client/annotations/send.ts`：提交时把「一次性覆盖 || 持久偏好」传入；发送尝试结束（成功或失败）后复位一次性标记。
- `src/client/annotations/chip.tsx`：批注 ≥2 条时在批注 chip 旁显示「逐条回应」开关（`aria-pressed`，开启时显示 `✓`，点击持久化）；`Alt+Enter` 捕获阶段监听只武装下一次发送的一次性覆盖，不 `preventDefault`、不干扰宿主发送。
- `src/client/locales.ts`：zh/en 新增 `perItemToggle`、`perItemToggleTitle`、`perItemHint`。
- `tests/per-item.spec.tsx`（新增）：纯函数、偏好/一次性状态、ContextChips 组件、真实 `submitControlledInput` 路径。
- 与 0.8.9-lyre.1 的差异：旧版只改了构建产物 `lib/client.js`，版本升级就会丢；本 fork 改在 `src/`，`pnpm build` 可复现。

### 2) 会话列表过滤改为可配置、默认关闭（本机侧栏冲突修复）

- `src/settings.ts`：宿主 Config 新增 `hideSideSessions: z.boolean().default(false).volatile()`。
- `src/client/preferences.ts`、`src/client/settings.tsx`：偏好读取与「在会话列表过滤侧聊」开关（默认关；修改后需刷新页面生效）。
- `src/client/sidechat/visibility.tsx`：
  - 等待宿主配置加载（`loading` 结束）后一次性决定；`unavailable` 视为关闭。
  - **关闭（默认）**：绝不调用 `registerSessionListFilter`，不替换 `sidebar.workspaces` 插槽、不注册空 wake 组件；不迁移 metaStore/recentClosed 里的旧 childId；并清除旧版本留在浏览器里的 `dsh-sidenote:side-sessions:v1` 隐藏名单。
  - **开启**：保持上游 0.8.13 的 legacy/native 逻辑（legacy 迁移并隐藏；native 仅在本地已有隐藏名单时注册过滤器）。
- `src/client/host/sessionVisibility.ts`：增加 `enabled` 开关；关闭时 `hide()`/`begin()` 为 no-op、不写 localStorage（`sidechat/lifecycle.ts` 与 `sidechat/cache.ts` 的既有调用同样被拦住，无需改这两处）；新增 `clear()` 与 `clearSessionVisibility()`。
- `tests/session-visibility.spec.tsx`、`tests/native-quote-preferences.spec.tsx`：更新默认关闭语义并补充默认关闭/异步偏好/旧键清理/开启后上游行为等用例。
- **这是与 0.8.9-lyre.1 行为差异最大的一项**：旧版直接让 `registerSessionListFilter` 第一行 `return`，侧聊因此出现在左侧会话列表；在 0.8.13 的 DSH 0.3 原生侧聊下，侧聊由**宿主官方侧聊服务**按 `origin: 'side'` 排除在左侧会话列表之外，并显示在来源会话面板的「侧边对话」分区里，保存为正式会话后才进入常规列表。本 fork 默认不改写宿主这一行为（插件也无法用旧的插槽过滤把它“显示回来”）；开关只控制插件旧版的本地过滤与旧隐藏名单。若你要的是“侧聊在左侧列表可见”，本 fork 不提供该行为。

### 3) 批量 unarchive 守卫（legacy 路径补强）

- `src/client/sidechat/SideChatPanel.tsx`：把 `unarchiveSideSession` 从 retain effect 拆出为独立 effect，只有 `visible === true && childId !== undefined` 才调用。
- 原生路径 0.8.13 上游已在 `unarchiveSideSession` 中 `if (sidechatOf(ctx)) return`；本次保留该早退。legacy 路径下，后台恢复的历史 Tab 不再批量解归档，用户切到该 Tab（`visible` 变 true）时才自愈解归档。
- `tests/sidechat-unarchive.spec.tsx`（新增）：组件级验证不可见不调用、可见才调用。

### 4) `sessionStatus` 崩溃补丁 —— 不携带

0.8.9-lyre.1 的 `sessionStatusSource` 补丁（先 `ctx.get("uiSession.sessionStatus")`、再回退旧属性）已被上游 0.8.11（#117）用 `registerSessionStatusSource` + 动态 `ctx.inject` + `WeakMap` 生命周期替代，0.8.13 直接使用上游实现。本 fork 采用上游，不保留旧补丁。

### 5) 元数据

- `version` → `0.8.13-lyre.1`（预发布标签；仅本地 tarball 安装用，未发 npm）。
- `files` 增加 `FORK-NOTES.md`（本文件）。
- 其余 `engines`、`dshSupport`、依赖与上游 0.8.13 一致。

## 与 0.8.9-lyre.1 的逐项核对（含旧 FORK-NOTES 漏项）

| 0.8.9-lyre.1 本地差异 | 本 fork 处理 | 依据/位置 |
|---|---|---|
| 1. sessionStatus 崩溃补丁 | 丢弃，采用上游 | 上游 0.8.11 `registerSessionStatusSource`（`src/client/host/chat.ts`） |
| 2. 批量 unarchive（visible-only 守卫） | 移植到 legacy 路径；native 保留上游早退 | `SideChatPanel.tsx`、`lifecycle.ts` |
| 3. 关闭侧聊列表过滤 | 改为 Config 开关，默认关闭；关闭时清旧隐藏键、不注册插槽过滤器 | `settings.ts`、`visibility.tsx`、`sessionVisibility.ts` |
| 4. 「逐条回应」批注开关 | 完整移植到 TS 源（旧 FORK-NOTES 漏记了这一组） | `annotations/perItem.ts`、`format.ts`、`send.ts`、`chip.tsx`、`locales.ts` |
| 5. 元数据（version / engines / verified） | 版本改为 `0.8.13-lyre.1`；engines 沿用上游 0.3.x 范围，不再放宽到 0.2.x；verified 不追加未经完整验收的版本 | `package.json` |

## 构建与安装

```powershell
# 在 fork 仓库根目录（建议使用 DSH 自带 Node 24.22.3）
pnpm install
pnpm run typecheck
pnpm run build
pnpm pack          # 产出 dsh-sidenote-0.8.13-lyre.1.tgz

# 安装到指定 profile（profile 名按需替换；不要在未备份的日常 profile 上试用）
dsh plugin --profile <name> add "file:<绝对路径>\dsh-sidenote-0.8.13-lyre.1.tgz"
```

安装后需重启宿主或由插件管理器热应用。本机验证结果见下文「验证」。

## 验证

以下是本 fork 在 Windows（Node v24.22.3）上的实际结果；未执行的项如实标注。

- `pnpm run typecheck`：通过。
- `pnpm run build` + `pnpm pack`：通过；构建产物含 `perItemHint`（3 处）、`dsh-sidenote:per-item:v1`、`hideSideSessions` 等标记，`tests/bundle-integrity.spec.ts` 通过。
- 单元测试（`vitest run`）：
  - 新增/修改的定向用例全部通过：`tests/per-item.spec.tsx`（17）、`tests/session-visibility.spec.tsx`、`tests/native-quote-preferences.spec.tsx`、`tests/sidechat-unarchive.spec.tsx` 及 `context-protocol` / `annotation-submission` / `send-interceptor` 等回归。
  - 全量单测在本机用临时 locale 补丁（Windows Node `navigator.language` 为 `zh-CN`，上游用例默认断言英文文案）并排除需要 bash 的两个用例后：48 个测试文件、564 个用例全部通过。`tests/compatibility-window.spec.ts`（需要 bash）与 `tests/e2e-cleanup.spec.ts`（需要 bash）在本机未运行，属于上游测试的环境依赖，不是本次改动引入。
- 架构门：`node scripts/check-arch.mjs` 在上游原脚本中存在 Windows 路径 bug（`new URL('..').pathname` 产生 `E:\E:\...`；`relative()` 反斜杠导致 host 文件误报），本机用临时修正路径的副本运行，结果「架构硬门通过（2 条既有预算警告：locales.ts、tests/e2e/annotations.e2e.ts，非阻断）」。
- 宿主冒烟（DSH 0.3.0-rc.2，独立 scratch `DSH_HOME`）：上游 `onboarding` + `mount-direct` 10 个用例通过；`annotations` + `visibility` 16 个通过、1 个需真实账号模型的用例跳过；fork 专项用例（设置默认关闭 + 逐条回应写入真实宿主消息）通过。详见文末「宿主冒烟记录」。

### 本机验证中未覆盖/已知风险

- 未在真实 desktop profile（含 better-sidebar 0.35.1 与 QA 工作台等其它侧栏插件）上直接替换安装；本 fork 通过「默认不注册列表过滤器」避免该冲突向量，但真实组合仍建议按上面的「安装」在备份后验证。
- `hideSideSessions` 是启动时一次性决定，修改开关后须刷新页面；这是设置文案里明示的行为。
- 逐条回应开关是模块级一次性状态（沿用 0.8.9 补丁），主/侧聊同时存在时由先读到的一次发送消费；持久偏好本身是全局 localStorage key。
- 0.8.13 上游依赖 `@deepseek-ai/dsh-client-ui-sidechat@0.3.0-rc.1`，而本机宿主是 0.3.0-rc.2；兼容性以宿主冒烟结果为准。

## 上游跟进

```powershell
git fetch upstream --tags
git switch local/v0.8.13-lyre.1
git rebase v<新版本tag>            # 或 merge，按当次上游改动选择
pnpm install
pnpm run typecheck && pnpm run build && pnpm test
```

维护原则：本 fork 只保留「逐条回应」与「列表过滤默认关闭 / unarchive 守卫」两类补丁；其余功能与上游 rebase。上游若自己实现了逐条回应或可配置列表过滤，应优先采用上游并删除本 fork 对应补丁，同时更新本文件。

## 许可

MIT，原作者 gyixuan。本 fork 的修改同样以 MIT 发布；保留 `LICENSE` 与原作者信息。

## 宿主冒烟记录

2026-12-17，Windows，DSH CLI `0.3.0-rc.2`，Node `v24.22.3`。

- 环境：独立 scratch `DSH_HOME`（不触碰本机 desktop profile）；`web` profile 由模板创建，用 `dsh plugin --profile web add` 安装 `@deepseek-ai/dsh-client-ui-sidechat@0.3.0-rc.2` 与本 fork tarball；使用上游 e2e 的 controlled-model / retained-compaction / runtime-inventory fixture；用 `scripts/seed-session.mjs` 造真实完成轮会话；`dsh web --port 0 --no-open`，Playwright 1.62.1 以本机 Edge（channel=msedge）无头运行。
- `onboarding.e2e.ts` + `mount-direct.e2e.ts`：10 passed（27.8s）。覆盖宿主加载、真实 fork、侧聊历史/输入框、主侧输入框兼容。
- `annotations.e2e.ts` + `visibility.e2e.ts`：16 passed、1 skipped（1.7m；跳过的是需要账号 Flash 的真实模型用例）。visibility 用例确认：默认关闭插件列表过滤时，DSH 0.3 原生侧聊仍不出现在左侧会话列表，保存为正式会话后才出现。
- fork 专项用例（临时编写、未入库）：设置页「在会话列表过滤侧聊」开关默认 `aria-checked=false`；≥2 条批注出现「逐条回应」开关且默认关，点击后写入 `dsh-sidenote:per-item:v1=1`；发送后宿主会话日志中的用户消息含 `<sidenote-context version="4">` 与 `本消息含 2 条批注` 逐条 hint。1 passed（7.8s）。
- runtime inventory：`dsh-sidenote` 版本 `0.8.13-lyre.1`，来源 `active-client-bundle`；`@deepseek-ai/dsh-client-ui-sidechat` 未作为独立 active bundle 出现（已被本插件接管），无重复侧聊 UI。
- 未覆盖：真实 desktop profile（better-sidebar 0.35.1 + QA 工作台等其它侧栏插件）；其他 0.3.x 宿主；上游完整 e2e 套件全量回归。
