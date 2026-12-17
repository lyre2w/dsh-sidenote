/**
 * 「逐条回应」偏好与 Alt+Enter 一次性覆盖。
 *
 * 持久偏好存 localStorage（`dsh-sidenote:per-item:v1`，'1' 开、'0' 关），
 * 读取失败或 Storage 不可用一律按关；一次性标记只在本页生命周期内有效，
 * 每次发送尝试结束后复位。这里只做状态存取，react-free，可独立单测。
 */

/** 持久偏好的 localStorage key。 */
export const PER_ITEM_STORAGE_KEY = 'dsh-sidenote:per-item:v1'

let perItemOnce = false

/** 持久偏好；未设置、非法值或 Storage 不可用 → 关。 */
export function perItemPreferred(): boolean {
  try { return globalThis.localStorage?.getItem(PER_ITEM_STORAGE_KEY) === '1' } catch { return false }
}

/** 写入持久偏好；Storage 不可用时静默失败（不阻塞本次操作）。 */
export function setPerItemPreferred(on: boolean): void {
  try { globalThis.localStorage?.setItem(PER_ITEM_STORAGE_KEY, on ? '1' : '0') } catch { /* Storage 不可用：偏好无法持久化。 */ }
}

/** Alt+Enter 一次性开启：让下一次发送尝试临时要求逐条回应。 */
export function armPerItemOnce(): void { perItemOnce = true }

/** 一次性覆盖是否已武装。 */
export function perItemOnceArmed(): boolean { return perItemOnce }

/** 发送尝试结束（成功或失败）后复位一次性覆盖。 */
export function resetPerItemOnce(): void { perItemOnce = false }

/** 本次发送是否请求逐条回应（一次性覆盖或持久偏好）。条数门槛由 buildProtocolBlock 判定。 */
export function perItemRequested(): boolean { return perItemOnce || perItemPreferred() }
