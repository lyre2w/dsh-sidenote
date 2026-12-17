/** @vitest-environment jsdom */
import { act, createElement, useSyncExternalStore, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Context, SessionListSnapshot } from '../src/client/host/contracts.ts'
import { createSessionVisibility, sessionVisibilityOf, visibleSessionList } from '../src/client/host/sessionVisibility.ts'
import { registerSessionListFilter } from '../src/client/host/sessionList.tsx'
import { bindSidechat } from '../src/client/host/sidechat.ts'
import { clearRootContext } from '../src/client/host/sidebar.ts'
import { openSession } from '../src/client/host/navigation.ts'
import { forkAndRegister, saveSideChatSession } from '../src/client/sidechat/lifecycle.ts'
import { registerSideSessionVisibility } from '../src/client/sidechat/visibility.tsx'
import { dropSideChatMeta, writeSideChatMeta } from '../src/client/sidechat/metaStore.ts'
import { recordClosedSideChat } from '../src/client/sidechat/recentClosed.ts'
import { createSidenotePreferences, type SidenoteConfigForm } from '../src/client/preferences.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); clearRootContext() })
afterEach(() => { for (const root of roots.splice(0)) act(() => root.unmount()); document.body.replaceChildren(); vi.restoreAllMocks(); clearRootContext() })
const listOf = (...ids: string[]) => ({ ids, byId: Object.fromEntries(ids.map(id => [id, { title: id, blank: false }])), phase: 'ready' as const })
const enabledVisibility = () => createSessionVisibility({ enabled: true })
const KEY = 'dsh-sidenote:side-sessions:v1'

type PreferenceSnapshot = ReturnType<SidenoteConfigForm['getSnapshot']>

function preferenceFixture(initial: PreferenceSnapshot) {
  const listeners = new Set<() => void>()
  let state = initial
  const form = {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    set: vi.fn(async () => true),
  } as unknown as SidenoteConfigForm
  const preferences = createSidenotePreferences(form)
  return {
    form, preferences,
    publish(next: PreferenceSnapshot) { state = next; for (const listener of [...listeners]) listener() },
    dispose: () => preferences.dispose(),
  }
}

const preferencesWith = (hideSideSessions: boolean) => preferenceFixture({
  status: 'ready', value: { hideNativeQuote: true, hideSideSessions }, writable: true,
})

function visibilityHarness(options: { sidechat?: boolean } = {}) {
  const cleanups: Array<() => void> = []
  const list = listOf('parent')
  const inject = vi.fn((_name: string, callback: () => () => void) => {
    const dispose = callback()
    cleanups.push(dispose)
    return dispose
  })
  const register = vi.fn(() => () => {})
  const entries = vi.fn(() => [])
  const subscribe = vi.fn(() => () => {})
  const ctx = {
    get: () => undefined,
    sessions: { list: { getSnapshot: () => list, subscribe: () => () => {} } },
    workspaces: { unarchiveSession: async () => {} },
    slots: { entries, subscribe, inject, register },
    effect(fn: () => () => void) { cleanups.push(fn()) },
  } as unknown as Context
  if (options.sidechat === true) bindSidechat(ctx, {
    fork: async () => ({ ok: true, value: { sessionId: 'child' } }),
    archiveUnused: async () => ({ ok: true, value: { archived: false } }),
  })
  return { ctx, cleanups, inject, register, entries, subscribe }
}

it('hides new rows before the RPC resolves, keeps existing rows live, and reveals unrelated concurrent creations', () => {
  const visibility = enabledVisibility()
  const before = listOf('parent')
  const finish = visibility.begin(before)
  const during = listOf('parent', 'child', 'other')
  during.byId.parent!.title = 'updated while creating'
  const filtered = visibleSessionList(during, visibility.getSnapshot())
  expect(filtered.ids).toEqual(['parent'])
  expect(filtered.byId.parent!.title).toBe('updated while creating')
  expect(during.ids).toEqual(['parent', 'child', 'other'])
  visibility.hide('child')
  finish(); finish()
  expect(visibleSessionList(during, visibility.getSnapshot()).ids).toEqual(['parent', 'other'])
  expect(visibleSessionList(during, visibility.getSnapshot()).byId.child).toBeUndefined()
})

it('keeps concurrent creation gates independent and releases a failed operation', () => {
  const visibility = enabledVisibility()
  const first = visibility.begin(listOf('parent'))
  const second = visibility.begin(listOf('parent'))
  first()
  expect(visibleSessionList(listOf('parent', 'formal'), visibility.getSnapshot()).ids).toEqual(['parent'])
  second()
  expect(visibleSessionList(listOf('parent', 'formal'), visibility.getSnapshot()).ids).toEqual(['parent', 'formal'])
})

it('keeps more than five children hidden after reload and ignores the former show preference', () => {
  const visibility = enabledVisibility()
  const children = Array.from({ length: 8 }, (_, index) => `child-${index}`)
  visibility.hide(...children)
  const reloaded = enabledVisibility()
  const list = listOf('parent', ...children)
  expect(visibleSessionList(list, reloaded.getSnapshot()).ids).toEqual(['parent'])
  const off = reloaded.watch()
  localStorage.setItem('dsh-sidenote:side-sessions:v1', JSON.stringify({ ids: children, show: true }))
  window.dispatchEvent(new StorageEvent('storage', { key: 'dsh-sidenote:side-sessions:v1' }))
  expect(visibleSessionList(list, reloaded.getSnapshot()).ids).toEqual(['parent'])
  expect(visibleSessionList(list, enabledVisibility().getSnapshot()).ids).toEqual(['parent'])
  expect(enabledVisibility().getSnapshot().hidden.size).toBe(8)
  off()
})

it('retains in-memory hiding if storage is unavailable and passes unknown host shapes through', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
  const visibility = enabledVisibility()
  visibility.hide('child')
  expect(visibleSessionList(listOf('parent', 'child'), visibility.getSnapshot()).ids).toEqual(['parent'])
  const unknown = { renamedCatalog: ['child'] }
  expect(visibleSessionList(unknown, visibility.getSnapshot())).toBe(unknown)
})

it('writes no hidden identities or pending gates while the list filter is off', () => {
  const visibility = createSessionVisibility()
  const finish = visibility.begin(listOf('parent'))
  visibility.hide('child')
  expect(visibility.getSnapshot().hidden.size).toBe(0)
  expect(visibility.getSnapshot().pending).toHaveLength(0)
  expect(visibleSessionList(listOf('parent', 'child', 'other'), visibility.getSnapshot()).ids).toEqual(['parent', 'child', 'other'])
  expect(localStorage.getItem(KEY)).toBeNull()
  finish()
})

function mountedWorkspace(options: { children?: Record<string, unknown>; enabled?: boolean } = {}) {
  const { children = { 'sidebar.workspaces.directoryFlow': {} }, enabled = true } = options
  const listeners = new Set<() => void>()
  const disposers: Array<() => void> = []
  const callbacks = new Set<() => void>()
  let list: SessionListSnapshot = listOf('parent')
  const useSessions = <T,>(selector: (state: SessionListSnapshot) => T) => useSyncExternalStore(
    fn => { listeners.add(fn); return () => { listeners.delete(fn) } }, () => selector(list),
  )
  const marker = {}
  const Original = ({ useSessions: readSessions, marker: received }: { useSessions: typeof useSessions; marker: unknown }) => {
    expect(received).toBe(marker)
    const state = readSessions(value => value)
    return <div>{(state.ids as string[]).map(id => <span key={id} data-session-row={id}>{id}</span>)}</div>
  }
  const entry = { component: Original as ComponentType<any>, children }
  const entries = [entry]
  const ctx = {
    get: () => undefined,
    slots: {
      entries: () => entries,
      subscribe: (_key: string, fn: () => void) => { callbacks.add(fn); return () => { callbacks.delete(fn) } },
      inject: (_key: string, callback: () => () => void) => { disposers.push(callback()); return () => {} },
      register: vi.fn(() => () => {}),
    },
    sessions: { list: { getSnapshot: () => list, subscribe: () => () => {} } },
    workspaces: { unarchiveSession: vi.fn() },
  } as unknown as Context
  const visibility = sessionVisibilityOf(ctx)
  if (enabled) visibility.enable()
  registerSessionListFilter(ctx, visibility)
  const host = document.createElement('div'); document.body.append(host)
  const root = createRoot(host); roots.push(root)
  const render = () => root.render(createElement(entry.component, { useSessions, marker }))
  act(render)
  return {
    ctx, visibility, entry, Original, host, entries,
    render,
    publish(next: SessionListSnapshot) { list = next; for (const fn of [...listeners]) fn() },
    registryChanged() { for (const fn of [...callbacks]) fn() },
    dispose() { for (const off of disposers) off() },
    rows: () => [...host.querySelectorAll('[data-session-row]')].map(node => node.getAttribute('data-session-row')),
  }
}

it('projects a real React workspace while leaving the global catalog untouched, then restores the native entry', () => {
  const env = mountedWorkspace()
  let finish!: () => void
  act(() => { finish = env.visibility.begin(env.ctx.sessions.list.getSnapshot()); env.publish(listOf('parent', 'child')) })
  expect(env.rows()).toEqual(['parent'])
  expect(env.ctx.sessions.list.getSnapshot().byId?.child).toBeDefined()
  act(() => { env.visibility.hide('child'); finish() })
  expect(env.rows()).toEqual(['parent'])
  act(() => { env.dispose(); env.render() })
  expect(env.entry.component).toBe(env.Original)
  expect(env.rows()).toEqual(['parent', 'child'])
})

it('handles late native entries, ignores unrelated entries, and preserves a subsequent replacement on cleanup', () => {
  const env = mountedWorkspace()
  const unrelated = { component: env.Original, children: {} }
  const late = { component: env.Original, children: { 'sidebar.workspaces.directoryFlow': {} } }
  env.entries.push(unrelated, late)
  env.registryChanged()
  expect(unrelated.component).toBe(env.Original)
  expect(late.component).not.toBe(env.Original)
  const replacement = () => null
  env.entry.component = replacement
  env.dispose()
  expect(env.entry.component).toBe(replacement)
  expect(late.component).toBe(env.Original)
})

for (const fallback of [false, true]) {
  it(`fork lifecycle never renders the early host row (${fallback ? 'busy create fallback' : 'idle fork'})`, async () => {
    const env = mountedWorkspace()
    let resolve!: (id: string) => void
    const request = new Promise<string>(yes => { resolve = yes })
    const binding = { session: { getSnapshot: () => ({ running: fallback, nodes: [] }) } }
    env.ctx.sessions.binding = vi.fn(() => binding) as never
    env.ctx.sessions.fork = fallback
      ? vi.fn(async () => { throw new Error('fork-unavailable: no completed turn') })
      : vi.fn(() => request)
    ;(env.ctx.sessions as unknown as { create: unknown }).create = vi.fn(() => request)
    writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', number: 1, createdAt: 1 })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let creating!: Promise<string>
    await act(async () => { creating = forkAndRegister(env.ctx, 'parent', 'tab'); await Promise.resolve() })
    act(() => env.publish(listOf('parent', 'child')))
    expect(env.rows()).toEqual(['parent'])
    await act(async () => { resolve('child'); await creating })
    expect(env.rows()).toEqual(['parent'])
    expect(env.visibility.getSnapshot().pending).toHaveLength(0)
    env.dispose()
  })
}

it('failed fork releases its gate without hiding another newly created regular session', async () => {
  const env = mountedWorkspace()
  env.ctx.sessions.binding = vi.fn(() => undefined)
  env.ctx.sessions.fork = vi.fn(async () => { throw new Error('offline') })
  await act(async () => { await expect(forkAndRegister(env.ctx, 'parent', 'tab')).rejects.toThrow('offline') })
  act(() => env.publish(listOf('parent', 'formal')))
  expect(env.rows()).toEqual(['parent', 'formal'])
  env.dispose()
})

it('leaves legacy side-chat forks visible while the list filter is off', async () => {
  const env = mountedWorkspace({ enabled: false })
  env.ctx.sessions.binding = vi.fn(() => ({ session: { getSnapshot: () => ({ running: false, nodes: [] }) } })) as never
  env.ctx.sessions.fork = vi.fn(async () => 'child')
  writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', number: 1, createdAt: 1 })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  await act(async () => { await forkAndRegister(env.ctx, 'parent', 'tab') })
  act(() => env.publish(listOf('parent', 'child')))
  expect(env.rows()).toEqual(['parent', 'child'])
  expect(env.visibility.enabled).toBe(false)
  expect(env.visibility.getSnapshot().hidden.has('child')).toBe(false)
  expect(env.visibility.getSnapshot().pending).toHaveLength(0)
  expect(localStorage.getItem(KEY)).toBeNull()
  env.dispose()
})

it('migrates live and closed identities before tab cleanup without depending on the recent menu cap', () => {
  const cleanups: Array<() => void> = []
  const ctx = {
    get: () => undefined, workspaces: {}, slots: { inject() {} },
    effect(fn: () => () => void) { cleanups.push(fn()) },
  } as unknown as Context
  writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', childId: 'live', number: 1, createdAt: 1 })
  recordClosedSideChat('parent', { childId: 'closed', parentSessionId: 'parent', title: 'Side', closedAt: 1 })
  const pref = preferencesWith(true)
  registerSideSessionVisibility(ctx, pref.preferences)
  dropSideChatMeta('parent', 'tab')
  for (let index = 0; index < 8; index++) recordClosedSideChat('parent', { childId: `later-${index}`, parentSessionId: 'parent', title: 'Side', closedAt: index + 2 })
  expect(enabledVisibility().getSnapshot().hidden).toEqual(new Set(['live', 'closed']))
  for (const off of cleanups) off()
  pref.dispose()
})

it('keeps the list filter off by default, clears old hiding, and migrates nothing', () => {
  localStorage.setItem(KEY, JSON.stringify({ ids: ['stale'] }))
  writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', childId: 'live', number: 1, createdAt: 1 })
  recordClosedSideChat('parent', { childId: 'closed', parentSessionId: 'parent', title: 'Side', closedAt: 1 })
  const env = visibilityHarness()
  const existing = sessionVisibilityOf(env.ctx)
  existing.enable()
  existing.hide('another')
  const pref = preferencesWith(false)
  registerSideSessionVisibility(env.ctx, pref.preferences)
  expect(env.inject).not.toHaveBeenCalled()
  expect(env.register).not.toHaveBeenCalled()
  expect(env.entries).not.toHaveBeenCalled()
  expect(localStorage.getItem(KEY)).toBeNull()
  expect(existing.enabled).toBe(false)
  expect(existing.getSnapshot().hidden.size).toBe(0)
  expect(existing.getSnapshot().pending).toHaveLength(0)
  expect(sessionVisibilityOf(env.ctx).getSnapshot().hidden.size).toBe(0)
  for (const off of env.cleanups) off()
  pref.dispose()
})

it('waits for the async preference, treats unavailable as off, and decides only once', () => {
  localStorage.setItem(KEY, JSON.stringify({ ids: ['stale'] }))
  writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', childId: 'live', number: 1, createdAt: 1 })
  const env = visibilityHarness()
  const pref = preferenceFixture({ status: 'loading', value: undefined, writable: false })
  registerSideSessionVisibility(env.ctx, pref.preferences)
  expect(env.inject).not.toHaveBeenCalled()
  expect(env.register).not.toHaveBeenCalled()
  expect(localStorage.getItem(KEY)).not.toBeNull()
  pref.publish({ status: 'unavailable', value: undefined, writable: false })
  expect(env.inject).not.toHaveBeenCalled()
  expect(env.register).not.toHaveBeenCalled()
  expect(localStorage.getItem(KEY)).toBeNull()
  expect(sessionVisibilityOf(env.ctx).getSnapshot().hidden.size).toBe(0)
  pref.publish({ status: 'ready', value: { hideNativeQuote: true, hideSideSessions: true }, writable: true })
  expect(env.inject).not.toHaveBeenCalled()
  expect(sessionVisibilityOf(env.ctx).enabled).toBe(false)
  for (const off of env.cleanups) off()
  pref.dispose()
})

it('stops waiting for preferences when the plugin is disposed', () => {
  const env = visibilityHarness()
  const pref = preferenceFixture({ status: 'loading', value: undefined, writable: false })
  registerSideSessionVisibility(env.ctx, pref.preferences)
  for (const off of env.cleanups.splice(0)) off()
  pref.publish({ status: 'ready', value: { hideNativeQuote: true, hideSideSessions: true }, writable: true })
  expect(env.inject).not.toHaveBeenCalled()
  expect(env.register).not.toHaveBeenCalled()
  pref.dispose()
})

it('migrates legacy live and closed children, watches storage, and registers the filter when enabled', () => {
  localStorage.setItem(KEY, JSON.stringify({ ids: ['stale'] }))
  writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', childId: 'live', number: 1, createdAt: 1 })
  recordClosedSideChat('parent', { childId: 'closed', parentSessionId: 'parent', title: 'Side', closedAt: 1 })
  const env = visibilityHarness()
  const pref = preferencesWith(true)
  registerSideSessionVisibility(env.ctx, pref.preferences)
  expect(env.inject).toHaveBeenCalledWith('sidebar.workspaces', expect.any(Function))
  expect(env.register).toHaveBeenCalled()
  const visibility = sessionVisibilityOf(env.ctx)
  expect(visibility.enabled).toBe(true)
  expect(visibility.getSnapshot().hidden).toEqual(new Set(['stale', 'live', 'closed']))
  expect(JSON.parse(localStorage.getItem(KEY) ?? '{}').ids.sort()).toEqual(['closed', 'live', 'stale'])
  localStorage.setItem(KEY, JSON.stringify({ ids: ['remote'] }))
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
  expect(visibility.getSnapshot().hidden).toEqual(new Set(['remote']))
  for (const off of env.cleanups.splice(0)) off()
  localStorage.setItem(KEY, JSON.stringify({ ids: ['after-cleanup'] }))
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
  expect(visibility.getSnapshot().hidden).toEqual(new Set(['remote']))
  pref.dispose()
})

it('leaves native sessions to the host unless local hidden ids already exist', () => {
  writeSideChatMeta({ tabId: 'tab', sessionId: 'parent', childId: 'live', number: 1, createdAt: 1 })
  const empty = visibilityHarness({ sidechat: true })
  const pref = preferencesWith(true)
  registerSideSessionVisibility(empty.ctx, pref.preferences)
  expect(empty.inject).not.toHaveBeenCalled()
  expect(empty.register).not.toHaveBeenCalled()
  expect(sessionVisibilityOf(empty.ctx).getSnapshot().hidden.size).toBe(0)
  expect(sessionVisibilityOf(empty.ctx).enabled).toBe(false)
  for (const off of empty.cleanups) off()
  pref.dispose()

  localStorage.setItem(KEY, JSON.stringify({ ids: ['old'] }))
  const seeded = visibilityHarness({ sidechat: true })
  const seededPref = preferencesWith(true)
  registerSideSessionVisibility(seeded.ctx, seededPref.preferences)
  expect(seeded.inject).toHaveBeenCalledWith('sidebar.workspaces', expect.any(Function))
  const visibility = sessionVisibilityOf(seeded.ctx)
  expect(visibility.enabled).toBe(true)
  expect(visibility.getSnapshot().hidden).toEqual(new Set(['old']))
  for (const off of seeded.cleanups) off()
  seededPref.dispose()
})

it('uses the available host navigator and closes the source tab before opening the saved copy', async () => {
  const order: string[] = []
  const workspace = { openSession: vi.fn((id: string) => { order.push(`open:${id}`) }) }
  const ctx = {
    get: (name: string) => name === 'uiWorkspace' ? workspace : undefined,
    sessions: { fork: vi.fn(async () => 'saved'), open: vi.fn(), binding: () => ({ session: { getSnapshot: () => ({ running: false }) } }), list: { getSnapshot: () => ({ current: 'parent' }) } },
  } as unknown as Context
  await saveSideChatSession(ctx, 'child', () => { order.push('close') }, 'parent')
  expect(order).toEqual(['close', 'open:saved'])
  expect(ctx.sessions.fork).toHaveBeenCalledWith({ sessionId: 'child', increaseTitle: true })
  expect(sessionVisibilityOf(ctx).getSnapshot().hidden.has('saved')).toBe(false)
  expect(ctx.sessions.open).not.toHaveBeenCalled()
  const legacy = { get: () => undefined, sessions: { open: vi.fn() } } as unknown as Context
  openSession(legacy, 'parent')
  expect(legacy.sessions.open).toHaveBeenCalledWith('parent')
  expect(() => openSession({ get: () => undefined, sessions: {} } as unknown as Context, 'parent')).toThrow('navigation is unavailable')
})

it('后台保存只关闭捕获的源标签，保留用户切换后的主会话', async () => {
  let current = 'parent-A'
  let finish!: (id: string) => void
  const fork = new Promise<string>(resolve => { finish = resolve })
  const closeSource = vi.fn()
  const closeCurrent = vi.fn()
  const navigate = vi.fn()
  const ctx = {
    get: (name: string) => name === 'sidebarRight' ? { openTab() {}, close: closeCurrent } : name === 'uiWorkspace' ? { openSession: navigate } : undefined,
    sessions: { fork: () => fork, binding: () => ({ session: { getSnapshot: () => ({ running: false }) } }), list: { getSnapshot: () => ({ current }) } },
  } as unknown as Context
  const pending = saveSideChatSession(ctx, 'child-A', closeSource, 'parent-A')
  current = 'parent-B'
  finish('saved-A')
  await pending
  expect(closeSource).toHaveBeenCalledOnce()
  expect(closeCurrent).not.toHaveBeenCalled()
  expect(navigate).not.toHaveBeenCalled()
})

it.each(['running', 'queued', 'submitting', 'draft', 'attachment', 'annotation'])('keeps the source open instead of saving an incomplete %s session', async state => {
  const fork = vi.fn()
  const close = vi.fn()
  const input = { setDraft() {}, submit() {}, state: { subscribe: () => () => {}, getSnapshot: () => ({ draft: state === 'draft' ? 'unsent work' : '', attachmentIds: state === 'attachment' ? ['file'] : [], phase: state === 'submitting' ? 'submitting' : 'plain', queue: state === 'queued' ? [{}] : [] }) } }
  const ctx = {
    get: (name: string) => name === 'conversation' ? { input: { for: () => input } } : name === 'sidebarRight' ? { openTab() {}, close } : undefined,
    sessions: { fork, scope: () => ({}), binding: () => ({ session: { getSnapshot: () => ({ running: state === 'running' }) } }) },
  } as unknown as Context
  await expect(saveSideChatSession(ctx, 'child', close, 'parent', { countActive: () => state === 'annotation' ? 1 : 0 })).rejects.toThrow()
  expect(fork).not.toHaveBeenCalled()
  expect(close).not.toHaveBeenCalled()
})
