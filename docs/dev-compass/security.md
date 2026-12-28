# 安全与威胁模型 · dsh-sidenote

## 用户原文与明确裁决

- 暂无独立安全裁决，见 [principles.md](principles.md) 的用户区。

---

## Agent 维护记录

### 范围与依据

- 基线：`0.8.13-lyre.1` → 本轮 `0.8.13-lyre.2`。判定触发事实：宿主 HTTP 路由、消息注入、宿主 DOM 与会话存储访问、桌面 profile 安装。

### 资产与信任边界

- 资产：本机会话内容、批注与侧聊元数据、宿主 profile 配置、父会话 agent 的注入通道。
- 边界：浏览器页面 ↔ 本机 DSH 宿主 HTTP；插件宿主半包 ↔ 父会话 `agents.get(id).inject`；插件浏览器半包 ↔ 宿主 DOM/remote/commands。
- `/sidenote/reflow` 只应由同源/本机可信页面调用：`isTrustedApiRequest` 检查 Host 为 loopback 或 `webRuntime.trustedHosts`，拒绝 `sec-fetch-site: cross-site` 与不匹配/`null` Origin；请求体上限 64 KiB，要求 `parentSessionId` 与非空 `items`。
- 注入消息由 `createUserMessage` 创建，来源 `kind: 'dsh-sidenote'`、`form: 'notice'`、`summary` 截断到 120 字符；注入文本来自由用户在侧聊中确认回流的内容。无外部网络出口、无新增凭据读写。

### 威胁范围

- 跨站请求伪造/本机服务被网页滥用调用回流路由：由信任栅栏和 body 上限降低；栅栏不是强认证（代码注释已明示），若宿主改为公网暴露需重新评估。
- 恶意/误触发向父会话注入非预期指令：回流是用户显式动作；插件只转发请求体中的文本，不扩大权限；父会话 agent 仍受宿主权限预设约束。
- 浏览器存储与 DOM 读取：仅本页面同源 localStorage/sessionStorage；会话 ID 与批注内容保存在本机浏览器存储，不在插件内上传。
- 兼容适配误启用不可信包：打包与安装前核对 tgz 来源与包内 `package.json`；本轮只从本地 fork 构建产物安装。真实宿主验证使用隔离 scratch `DSH_HOME` 与临时 token，不使用产品凭据。

### 范围外与已知限制

- 不提供额外认证、租户隔离或插件沙箱；依赖 DSH 宿主本身。
- `isTrustedApiRequest` 允许缺少 Origin 的请求（由 Host 栅栏约束）；DNS rebinding/cross-site 防护不是密码学认证。
- 本地浏览器存储的隐私依赖用户本机账户边界；待确认是否需要加密存储。

### 控制与验证

- 代码控制：`src/trust-fence.ts`、`src/index.ts`（路由、body 上限、参数校验、notice summary 截断）、`src/ownership.ts`（只接管精确官方包行）。
- 测试：`tests/host-reflow.spec.ts` 覆盖路由信任/校验/部分注入失败；`tests/native-sidechat.spec.ts` 与 `tests/ownership.spec.ts`（如存在）覆盖接管/释放；本轮 `typecheck`、`build`、架构门与真实 0.4 宿主冒烟通过。
- desktop profile 变更前已备份原清单到 `E:\DSH\temp\desktop-profile-backup-20261228`；未重启 live desktop 宿主。
- 文字约束：本文件与 `principles.md`。

### 复核触发

- 改造 `/sidenote/reflow` 的鉴权、请求体、注入内容或路由暴露面；新增外部网络调用/凭据/文件系统访问；改变宿主 profile 或权限预设。
