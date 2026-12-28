# 开发日志 · dsh-sidenote fork

## 用户原文与明确裁决

- 2026-12-28 任务：fork 源在 dsh-sidenote（分支 `local/v0.8.13-lyre.1`，工作树干净）；desktop profile 仍指向旧 tgz，且该包处于禁用态。0.4 适配至少要改 engines/peer/dshSupport、把 sidechat 依赖升到 `0.4.0-rc.1`、处理 LLM 类型映射，再重建打包并做真实 UI 冒烟。

---

## Agent 维护记录

### 2026-12-28 · 基线核查与 0.4 适配启动

- 基线：`local/v0.8.13-lyre.1` @ `b9e5055`，工作树干净；新分支 `local/v0.8.13-lyre.2`。
- 已核实：`package.json` 为 `0.8.13-lyre.1`，`engines.dsh` 与 `dsh.engines.dsh` 为 `>=0.3.0-0 <0.4.0-0`，sidechat 依赖 `0.3.0-rc.1`，`dshSupport` 为 `series: 0.3` / `verified: 0.3.0-rc.1`；`src/index.ts` 对 `@deepseek-ai/dsh-llm/message` 做模块增强。
- desktop profile 核查：依赖仍写 `file:E:/DSH/skills-dev/dsh-sidenote/dsh-sidenote-0.8.13-lyre.1.tgz`；`dsh.profile.bundles` 未包含 `dsh-sidenote`（处于禁用态）；`cordis.patch.yml` 仍保留 `side-chat` 配置行。
- 对照 DSH 0.4.0-rc.1：本机应用内宿主版本为 `0.4.0-rc.1`；sidechat 公开导出与 0.4 包路径仍在，官方 0.4 类型包已把 `MessageSourceMap` 增强写到 `@deepseek-ai/dsh-llm/types`。

### 2026-12-28 · 0.4 适配、真实 UI 与收尾

- 元数据与依赖：`0.8.13-lyre.2`；engines/dshSupport/peer 切到 0.4 系列；sidechat 依赖 `0.4.0-rc.1`；devDeps 对齐；primitives 值导入改 `/client`；`dsh-llm` 运行时 import root、类型增强 `/types`，host bundle external 加 `dsh-llm`。
- 真实 UI 首次冒烟发现 0.4 ChatSnapshot 已删 `legacy.nodes`，侧聊空白且 `conversation.chat.node` 槽报 `Cannot read properties of undefined (reading 'nodes')`。新增 `src/client/host/chat.ts` 的 0.4→legacy 适配器（按 `order`/`nodes.values()` 展平、稳定缓存、部分/运行中调用映射），接入 `NativeUserContext`、`NativeConversation`，并保留旧 legacy 路径。
- 发现并修复 unarchive：本 fork 替换官方 SideChat UI 后，`sidechatOf(ctx)` 早退会让可见侧聊标签无法自动恢复归档子会话；移除早退并保留可见性门控，补充单测与真实 UI 冒烟。
- 测试/脚本：新增 primitives React 替身与 locale setup；更新兼容窗口/图标断言（兼容 CRLF）；修复 `check-arch.mjs` Windows 路径；同步 `pnpm-workspace.yaml` 豁免与 Desktop 脚本默认版本。
- 文档：更新 `FORK-NOTES.md`、中英文兼容/使用/贡献/维护文档、`src/client/locales.ts` 设置提示。
- desktop profile：备份到 `E:\DSH\temp\desktop-profile-backup-20261228`；`package.json` 依赖改为 `lyre.2` tgz、bundles 加回 `dsh-sidenote`；锁文件与 node_modules 通过 pnpm 更新；`cordis.patch.yml` 保留。live desktop 未重启。
- 真实宿主验证（全新隔离 scratch，DSH CLI `0.4.0-rc.1` + Edge headless + controlled-model）：`onboarding + mount-direct + core` 12 passed；`annotations` 14 passed/1 skipped；`reply-defaults` 1 passed/1 skipped；`side-selection` 4 passed；`multiple` 3 passed/1 skipped；`recovery` 3 passed/1 skipped；`visibility` 2 passed；fork 专项（逐条回应持久化、Alt+Enter 一次性、归档后隐藏不调用/可见调用并恢复显示）3 passed。
- 门禁：`check:arch` 通过（2 非阻断警告）、`typecheck` 通过、`build` 通过、单测 49 files / 628 tests 通过（排除 Windows Git Bash 5000ms 超时的 `tests/e2e-cleanup.spec.ts` 3 例；完整运行仅该 3 例失败，其余 628 通过）。
