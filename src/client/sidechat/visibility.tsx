import type { Context } from '../host/contracts.ts'
import { registerSessionListFilter } from '../host/sessionList.tsx'
import { sidechatOf } from '../host/sidechat.ts'
import { clearSessionVisibility, sessionVisibilityOf } from '../host/sessionVisibility.ts'
import type { SidenotePreferences } from '../preferences.ts'
import { storedSideChatMetas } from './metaStore.ts'
import { allClosedSideChats } from './recentClosed.ts'

/**
 * Register the opt-in side-session list filter. The host config loads
 * asynchronously, so decide once it is no longer loading; unavailable counts as off.
 */
export function registerSideSessionVisibility(ctx: Context, preferences: SidenotePreferences): void {
  ctx.effect(() => {
    let decided = false
    let active = true
    let stopWatch: (() => void) | undefined
    let unsubscribe: () => void = () => {}
    const decide = (): void => {
      if (decided || !active) return
      const state = preferences.getSnapshot()
      if (state.status === 'loading') return
      decided = true
      unsubscribe()
      if (state.status !== 'ready' || !state.hideSideSessions) {
        clearSessionVisibility(ctx)
        return
      }
      const visibility = sessionVisibilityOf(ctx)
      const native = sidechatOf(ctx) !== undefined
      // Only the pre-0.3 browser list needs our filter. Native children already
      // carry a durable origin and must never enter a new local deny list.
      if (native && !visibility.getSnapshot().hidden.size) return
      visibility.enable()
      if (!native) {
        const ids = [...storedSideChatMetas(), ...allClosedSideChats()].flatMap(record => record.childId ? [record.childId] : [])
        visibility.hide(...ids)
      }
      stopWatch = visibility.watch()
      registerSessionListFilter(ctx, visibility)
    }
    unsubscribe = preferences.subscribe(decide)
    decide()
    return () => {
      active = false
      unsubscribe()
      stopWatch?.()
      stopWatch = undefined
    }
  }, 'dsh-sidenote: side session visibility')
}
