/** @vitest-environment jsdom */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { Context, SessionFace } from '../src/client/host/contracts.ts'
import { SideChatPanel } from '../src/client/sidechat/SideChatPanel.tsx'
import { createAnnotationStore } from '../src/client/annotations/model.ts'
import { createReflowStore } from '../src/client/reflow.ts'
import { clearRootContext } from '../src/client/host/sidebar.ts'
import { bindSidechat, sidechatOf } from '../src/client/host/sidechat.ts'

const { accept } = vi.hoisted(() => ({ accept: vi.fn() }))
vi.mock('../src/client/sidechat/useMainContext.ts', () => ({ useMainContext: () => ({
  boundarySeq: 0, messages: [], history: [], contextPending: true, accept,
}) }))
vi.mock('../src/client/sidechat/composer.ts', () => ({ useComposer: () => ({ machine: true, pending: false, hasDraft: false }) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []
afterEach(() => {
  for (const root of roots.splice(0)) act(() => { root.unmount() })
  document.body.replaceChildren()
  localStorage.clear(); sessionStorage.clear(); clearRootContext(); vi.restoreAllMocks()
})

it.each([false, true])('unarchives a side chat only when its tab is visible (native service=%s)', async native => {
  const snapshot = { running: false, nodes: [] }
  const session = { getSnapshot: () => snapshot, subscribe: () => () => {} } as unknown as SessionFace
  const binding = { session }
  const list = { phase: 'ready', byId: { child: {} } }
  const unarchiveSession = vi.fn(async () => {})
  const ctx = {
    get: () => undefined,
    sessions: {
      binding: () => binding,
      retain: () => ({ binding, ready: Promise.resolve(binding), release() {} }),
      list: { getSnapshot: () => list, subscribe: () => () => {} },
    },
    workspaces: { unarchiveSession },
  } as unknown as Context
  const unbind = native ? bindSidechat(ctx, { fork: vi.fn(), archiveUnused: vi.fn() }) : () => {}
  expect(sidechatOf(ctx) !== undefined).toBe(native)
  const meta = { sessionId: 'parent', parentSessionId: 'parent', tabId: 'tab', childId: 'child', boundarySeq: 0, number: 1, createdAt: 1 }
  const annotations = createAnnotationStore(Date.now, null)
  const reflow = createReflowStore()
  const root = createRoot(document.createElement('div'))
  roots.push(root)
  const render = (visible: boolean) => root.render(createElement(SideChatPanel, {
    ctx, scope: { sessionId: 'parent' }, tab: { id: 'tab', type: 'side', title: 'Side', meta }, visible,
    closeSource: () => {}, annotations, reflow, renderConversation: () => null,
  } as never))
  try {
    await act(async () => { render(false) })
    expect(unarchiveSession).not.toHaveBeenCalled()
    await act(async () => { render(true) })
    expect(unarchiveSession).toHaveBeenCalledWith('child')
    unarchiveSession.mockClear()
    await act(async () => { render(false) })
    await act(async () => { render(true) })
    expect(unarchiveSession).toHaveBeenCalledTimes(1)
  } finally { unbind() }
})
