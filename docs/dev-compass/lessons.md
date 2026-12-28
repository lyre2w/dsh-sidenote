# 开发经验与教训 · dsh-sidenote

## 用户原文与明确裁决

- 2026-12-28：适配 0.4 需要重建打包并做真实 UI 冒烟；静态看无硬阻断不等于 UI 兼容。

---

## Agent 维护记录

- **版本声明只是门禁，不是兼容性证据。** 只放宽 `engines`/peer 而不实际构建、安装、启动真实宿主，无法发现内部 UI 与私有 DOM 契约漂移。适用：宿主跨次版本升级。验证：类型检查 + 打包安装 + 真实 UI 冒烟缺一不可。案例：本轮 0.3 → 0.4 适配。
- **只改依赖版本不等于行为适配。** 0.4 的 sidechat 保持公开导出表面，但 Chat 已移除 `legacy` 快照并改 keyed `nodes` 存储；真实 UI 启动才暴露 `reading 'nodes'` 崩溃。失效边界：公开导出稳定但内部状态/DOM 变更时，静态类型检查无法兜底。适配应在宿主边界保留一份稳定投影，避免每个消费点各改一套。
- **测试 home 不要跨轮复用。** DSH 0.4 会把新 seed 会话登记到已有 workspace 索引；复用旧 scratch home 会让新 seed 会话不出现在树中，表现为所有 `openSeedSession` 超时；同时已有会话日志会污染后续测试的 wire 断言。验证前使用全新 scratch `DSH_HOME` 或重新生成索引。
- **真实 UI 的“仅可见调用”要用归档状态与网络请求同时核对。** 仅断言面板可见无法区分“没有触发 unarchive”与“触发了但无效果”；本轮在折叠右栏后检查归档集合与请求列表为空，展开后检查恰好一次 `workspace/unarchiveSession` 与归档清除。
- **构建产物是仓库根目录下被 .gitignore 忽略的生成物。** 打包前必须先 `pnpm build` 再 `pnpm pack`，并核对 tgz 内 `package.json`、依赖与 bundle 摘要；修改已安装的同版本 tgz 时 pnpm 可能报 “Already up to date”，验证应换全新 scratch profile 重新安装。
