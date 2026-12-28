# 路线图 · dsh-sidenote fork

## 用户原文与明确裁决

- 2026-12-28：先完成 DSH 0.4 适配（声明、sidechat 依赖、LLM 类型映射），再重建打包并做真实 UI 冒烟；desktop profile 仍指旧 tgz 且禁用。

---

## Agent 维护记录

### 当前阶段：DSH 0.4.0-rc.1 兼容（本轮已完成）

- 目标：fork 版本升到 `0.8.13-lyre.2`，可在本机 DSH 0.4.0-rc.1 打包、安装、启用并完成核心 UI 冒烟。
- 验收结果：
  1. 元数据与源码适配完成；`pnpm check:arch`、`pnpm typecheck`、`pnpm build`、单测（排除已知 Windows bash 超时文件）通过。
  2. 已产出 `dsh-sidenote-0.8.13-lyre.2.tgz`，内容为 lyre.2、0.4 范围与 `sidechat@0.4.0-rc.1`，client bundle 摘要与真实宿主加载一致。
  3. desktop profile 依赖指向新 tgz、`dsh-sidenote` 已回到 bundles、`cordis.patch.yml` 的 `side-chat` 配置保留；磁盘安装与 CLI 配置核验完成（live desktop 未重启）。
  4. 真实 0.4 宿主 UI 验证：开侧聊、继承上下文、批注落盘/发送、回流、逐条回应（开关持久化 + Alt+Enter 一次性）、unarchive（隐藏不调用、可见调用并恢复显示）均通过；细节与未覆盖范围见 [FORK-NOTES.md](../../FORK-NOTES.md)。
- 关键依赖：DSH 0.4.0-rc.1 的 sidechat 包与宿主客户端/协议行为；真实 UI 在隔离 web profile 中运行。

### 下一步（待用户决定）

- 真实模型 lane（Flash/账号模型）与桌面端重启后验收；如需继续，可另开独立分支/PR 到 fork `main` 或上游；本轮未发布 npm，未跑全量上游 E2E 矩阵。
