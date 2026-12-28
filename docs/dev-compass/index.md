# 开发航标

- 项目与范围：`dsh-sidenote` 本地 fork（上游基线 `v0.8.13` / `6a99d9a`，当前分支 `local/v0.8.13-lyre.2`），覆盖宿主入口、浏览器客户端、构建脚本与测试。
- 当前状态（2026-12-28）：`0.8.13-lyre.2` 已适配 DSH 0.4.0-rc.1 并完成真实 Web 宿主冒烟、打包与 desktop profile 磁盘更新（live 宿主未重启）；细节见 [FORK-NOTES.md](../../FORK-NOTES.md) 与 [development-log.md](development-log.md)。

- [最高指导原则](principles.md)
- [产品架构与初衷](architecture.md)
- [路线图](roadmap.md)
- [开发日志](development-log.md)
- [开发经验与教训](lessons.md)
- [Bug 记录](bugs.md)
- [关键联系与影响范围](context.md)
- [安全与威胁模型](security.md)

- 版本约定：`package.json` 为唯一版本事实源；上游基线与 fork 补丁说明见 [FORK-NOTES.md](../../FORK-NOTES.md)。fork 自用预发布标签按 `0.8.13-lyre.N` 递增；不发布到 npm。
- 仓库模式：本地 Git + GitHub fork（`origin` 为 `lyre2w/dsh-sidenote`，`upstream` 为 `g-yixuan/dsh-sidenote`）。
- 提交与同步：按仓库 [AGENTS.md](../../AGENTS.md)，修改走主题分支、经验证后提交；推送仅到 fork 主题分支，不改写上游历史。
- 公开文档入口：[README.md](../../README.md)、[兼容说明（中文）](../compatibility.md)、[兼容说明（English）](../compatibility_EN.md)。

| 模块 | 版本事实源 | 运行时位置 | 记录 |
| --- | --- | --- | --- |
| 宿主入口 | `package.json` | 打包后的 `lib/index.js`（`src/native.ts` → `src/index.ts`） | [architecture.md](architecture.md) |
| 浏览器客户端 | `package.json` | 打包后的 `lib/client.js`（`src/client/host/native.ts`） | [context.md](context.md) |
| 侧聊/批注/回流 | 同上 | 同一插件包内 `src/client/sidechat`、`annotate`、`annotations` | [bugs.md](bugs.md) |
| 本机 desktop profile | `C:/Users/lyre/.dsh/profiles/desktop/package.json` | 该 profile 的 `node_modules/dsh-sidenote` | [development-log.md](development-log.md) |

### 安全面判定

- 结论：需要，见 [security.md](security.md)。
- 依据：宿主半包对外注册 HTTP `/sidenote/reflow` 并校验请求信任边界，再向父会话 `agent.inject` 写入用户消息；客户端读写会话相关的浏览器存储并操作宿主 DOM；安装适配会修改本机 desktop profile。
