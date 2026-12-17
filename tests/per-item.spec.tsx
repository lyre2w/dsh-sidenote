/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Context, SessionInput } from '../src/client/host/contracts.ts'
import { buildProtocolBlock, splitProtocolPrefix } from '../src/client/annotations/format.ts'
import { createAnnotationStore } from '../src/client/annotations/model.ts'
import { createReflowStore } from '../src/client/reflow.ts'
import { createContextChips } from '../src/client/annotations/chip.tsx'
import {
  armPerItemOnce,
  PER_ITEM_STORAGE_KEY,
  perItemOnceArmed,
  perItemPreferred,
  perItemRequested,
  resetPerItemOnce,
  setPerItemPreferred,
} from '../src/client/annotations/perItem.ts'
import { submitControlledInput } from '../src/client/annotations/send.ts'
import { attachLocale, t } from '../src/client/locales.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const zh = { getSnapshot: () => ({ active: 'zh-CN' }), subscribe: () => () => {} }
const chat = (text: string) => ({ text, note: '' })
const documentSource = { sessionId: 'source', path: 'notes.md' }

beforeEach(() => {
  attachLocale(zh)
  localStorage.clear()
  resetPerItemOnce()
})

afterEach(() => {
  attachLocale(undefined)
  resetPerItemOnce()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('buildProtocolBlock per-item guidance', () => {
  it('adds the hint only when requested and keeps the unrequested output byte-identical', () => {
    const items = [chat('第一条'), chat('第二条'), chat('第三条')]
    const baseline = buildProtocolBlock(items)
    expect(buildProtocolBlock(items, [], {})).toBe(baseline)
    expect(buildProtocolBlock(items, [], { perItem: false })).toBe(baseline)
    expect(baseline).toBe('<sidenote-context version="4">\n'
      + `<guidance>${t('protocolGuidance')}</guidance>\n\n`
      + '<reference type="annotation" index="1" source="main-chat">\n<quote>第一条</quote>\n</reference>\n\n'
      + '<reference type="annotation" index="2" source="main-chat">\n<quote>第二条</quote>\n</reference>\n\n'
      + '<reference type="annotation" index="3" source="main-chat">\n<quote>第三条</quote>\n</reference>\n'
      + '</sidenote-context>')
    expect(baseline).not.toContain(t('perItemHint', { n: 3 }))

    const wire = buildProtocolBlock(items, [], { perItem: true })
    expect(wire).toContain('<sidenote-context version="4">')
    expect(wire).toContain(`<guidance>${t('protocolGuidance')} ${t('perItemHint', { n: 3 })}</guidance>`)
    expect(wire).toContain('本消息含 3 条批注')
    // The v4 reader still accepts the longer guidance and every reference.
    expect(splitProtocolPrefix(wire)).toMatchObject({
      annotations: [{ id: 1, quote: '第一条', note: '' }, { id: 2, quote: '第二条', note: '' }, { id: 3, quote: '第三条', note: '' }],
    })
  })

  it('never injects for a single chat annotation, even when requested', () => {
    const one = [chat('唯一批注')]
    expect(buildProtocolBlock(one, [], { perItem: true })).toBe(buildProtocolBlock(one))
    expect(buildProtocolBlock([], [], { perItem: true })).toBe('')
  })

  it('counts only chat annotations when documents and reflows share the envelope', () => {
    const withDocs = [{ text: '文档一', note: '', document: documentSource }, { text: '文档二', note: '', document: documentSource }, chat('唯一批注')]
    expect(buildProtocolBlock(withDocs, [], { perItem: true })).toBe(buildProtocolBlock(withDocs))

    const reflow = { id: 1, sessionId: 'source', sideTitle: '侧边', text: '回流结论', createdAt: 1 }
    const mixed = [{ text: '文档', note: '', document: documentSource }, chat('批注一'), chat('批注二')]
    const wire = buildProtocolBlock(mixed, [reflow], { perItem: true })
    expect(wire).toContain(` ${t('perItemHint', { n: 2 })}`)
    expect(wire).not.toContain(t('perItemHint', { n: 3 }))
  })

  it('uses the active locale copy for the hint', () => {
    attachLocale({ getSnapshot: () => ({ active: 'en-US' }), subscribe: () => () => {} })
    const wire = buildProtocolBlock([chat('first'), chat('second')], [], { perItem: true })
    expect(wire).toContain(t('perItemHint', { n: 2 }))
    expect(wire).toContain('This message carries 2 annotations')
  })
})

describe('per-item preference and one-shot state', () => {
  it('defaults off, persists 1/0, and accepts only 1 as on', () => {
    expect(perItemPreferred()).toBe(false)
    setPerItemPreferred(true)
    expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBe('1')
    expect(perItemPreferred()).toBe(true)
    setPerItemPreferred(false)
    expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBe('0')
    expect(perItemPreferred()).toBe(false)
    localStorage.setItem(PER_ITEM_STORAGE_KEY, 'true')
    expect(perItemPreferred()).toBe(false)
  })

  it('treats throwing or missing storage as off and never throws on write', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError') })
    expect(perItemPreferred()).toBe(false)
    vi.restoreAllMocks()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    expect(() => setPerItemPreferred(true)).not.toThrow()
    vi.restoreAllMocks()
    vi.stubGlobal('localStorage', undefined)
    expect(perItemPreferred()).toBe(false)
    expect(() => setPerItemPreferred(true)).not.toThrow()
  })

  it('arms and resets the one-shot override independently from the preference', () => {
    expect(perItemOnceArmed()).toBe(false)
    armPerItemOnce()
    expect(perItemOnceArmed()).toBe(true)
    expect(perItemRequested()).toBe(true)
    setPerItemPreferred(true)
    resetPerItemOnce()
    expect(perItemOnceArmed()).toBe(false)
    expect(perItemRequested()).toBe(true)
    setPerItemPreferred(false)
    expect(perItemRequested()).toBe(false)
  })
})

// ── ContextChips：开关、持久化、Alt+Enter 一次性监听 ─────────────────────────

function mountDock(annotationCount: number, sessionId = 'main') {
  const store = createAnnotationStore(() => 1, null)
  const reflow = createReflowStore(() => 1, null)
  for (let i = 0; i < annotationCount; i += 1) {
    store.add({ sessionId, anchorKey: `a${i}`, text: `原文${i}`, anchorText: `原文${i}`, occurrence: 0, note: '' })
  }
  const ctx = { get: () => undefined, sessions: { list: { getSnapshot: () => ({ current: sessionId }) }, binding: () => undefined } } as unknown as Context
  const Dock = createContextChips(ctx, store, reflow)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => root.render(<Dock session={{ sessionId, running: false }} input={{} as never} />))
  return {
    store,
    host,
    unmount: () => { act(() => root.unmount()); host.remove() },
  }
}

describe('ContextChips per-item toggle', () => {
  it('shows the toggle only for 2+ chat annotations and toggles plus persists it', () => {
    const dock = mountDock(2)
    try {
      const annotations = dock.host.querySelector<HTMLButtonElement>('[data-context-kind="annotations"]')
      expect(annotations?.textContent).toContain(t('chipMany', { n: 2 }))
      const toggle = dock.host.querySelector<HTMLButtonElement>('button[aria-pressed]')
      expect(toggle).not.toBeNull()
      expect(toggle!.textContent).toBe(t('perItemToggle'))
      expect(toggle!.getAttribute('title')).toBe(t('perItemToggleTitle'))
      expect(toggle!.getAttribute('aria-pressed')).toBe('false')
      expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBeNull()

      act(() => toggle!.click())
      expect(toggle!.getAttribute('aria-pressed')).toBe('true')
      expect(toggle!.textContent).toBe(`${t('perItemToggle')} ✓`)
      expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBe('1')
      // The toggle is not an annotation chip: it must not open the batch panel.
      expect(document.querySelector('[data-sidenote-context-preview]')).toBeNull()

      act(() => toggle!.click())
      expect(toggle!.getAttribute('aria-pressed')).toBe('false')
      expect(toggle!.textContent).toBe(t('perItemToggle'))
      expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBe('0')

      // Existing annotation chip selector and panel behavior stay intact.
      act(() => annotations!.click())
      const panel = document.querySelector('[data-sidenote-context-preview]')
      expect(panel?.textContent).toContain('原文0')
      expect(panel?.textContent).toContain('原文1')
    } finally { dock.unmount() }
  })

  it('initializes the toggle from the stored preference', () => {
    setPerItemPreferred(true)
    const dock = mountDock(2)
    try {
      const toggle = dock.host.querySelector<HTMLButtonElement>('button[aria-pressed]')
      expect(toggle?.getAttribute('aria-pressed')).toBe('true')
      expect(toggle?.textContent).toBe(`${t('perItemToggle')} ✓`)
    } finally { dock.unmount() }
  })

  it('hides the toggle for a single chat annotation', () => {
    const dock = mountDock(1)
    try {
      expect(dock.host.querySelector('[data-context-kind="annotations"]')).not.toBeNull()
      expect(dock.host.querySelector('button[aria-pressed]')).toBeNull()
    } finally { dock.unmount() }
  })

  it('arms the one-shot on Alt+Enter without swallowing the host event, and removes the listener', () => {
    const dock = mountDock(2)
    try {
      const target = document.createElement('div')
      document.body.append(target)
      const hostHandler = vi.fn()
      target.addEventListener('keydown', hostHandler)
      const altEnter = new KeyboardEvent('keydown', { key: 'Enter', altKey: true, bubbles: true, cancelable: true })
      act(() => { target.dispatchEvent(altEnter) })
      expect(perItemOnceArmed()).toBe(true)
      expect(altEnter.defaultPrevented).toBe(false)
      expect(hostHandler).toHaveBeenCalledOnce()
      expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBeNull()

      resetPerItemOnce()
      act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) })
      expect(perItemOnceArmed()).toBe(false)
      target.remove()

      dock.unmount()
      act(() => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', altKey: true, bubbles: true, cancelable: true }))
      })
      expect(perItemOnceArmed()).toBe(false)
    } finally { dock.unmount() }
  })

  it('does not arm on Alt+Enter with fewer than 2 chat annotations', () => {
    const dock = mountDock(1)
    try {
      act(() => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', altKey: true, bubbles: true, cancelable: true }))
      })
      expect(perItemOnceArmed()).toBe(false)
    } finally { dock.unmount() }
  })

  it('stops arming after the batch drops back to one chat annotation', () => {
    const dock = mountDock(2)
    try {
      act(() => { dock.store.remove(dock.store.listActive('main')[0]!.id) })
      expect(dock.host.querySelector('button[aria-pressed]')).toBeNull()
      act(() => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', altKey: true, bubbles: true, cancelable: true }))
      })
      expect(perItemOnceArmed()).toBe(false)
    } finally { dock.unmount() }
  })
})

// ── 真实 submitControlledInput 路径：偏好、一次性、失败复位 ─────────────────

function makeSendHarness(body = '正文') {
  const sessionId = 's1'
  const store = createAnnotationStore(() => 1, null)
  const reflow = createReflowStore(() => 1, null)
  const state = { draft: body, phase: 'plain' as const }
  const submitted: string[] = []
  let pendingText = ''
  let rejectNext = false
  const sessionState = { sessionId, running: false, nodes: [] as unknown[], promptError: undefined as { op: string; error: { message: string } } | undefined }
  const listeners = new Set<() => void>()
  const notify = () => { for (const listener of [...listeners]) listener() }
  const session = {
    getSnapshot: () => sessionState,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } },
  }
  const input = {
    state: { getSnapshot: () => ({ ...state }), subscribe: () => () => {} },
    setDraft: (text: string) => { state.draft = text },
    submit: () => {
      submitted.push(state.draft)
      if (rejectNext) {
        rejectNext = false
        sessionState.promptError = { op: 'send', error: { message: 'host rejected this send' } }
        notify()
        return
      }
      pendingText = state.draft
      state.draft = ''
      sessionState.nodes.push({ kind: 'user', seq: sessionState.nodes.length, content: [{ type: 'text', text: pendingText }] })
      notify()
    },
    notify: () => {},
  } as unknown as SessionInput
  const ctx = {
    sessions: {
      scope: () => ({}),
      binding: () => ({ session }),
      list: { getSnapshot: () => ({ current: sessionId }) },
    },
    get: (name: string) => name === 'conversation' ? { input: { for: () => input } } : undefined,
  } as unknown as Context
  return {
    store,
    submitted,
    addQuotes: (count: number) => {
      for (let i = 0; i < count; i += 1) {
        const text = `引用${store.listActive(sessionId).filter(item => !item.document).length + 1}`
        store.add({ sessionId, anchorKey: `k${text}`, text, anchorText: text, occurrence: 0, note: '' })
      }
    },
    rejectNextSend: () => { rejectNext = true },
    send: () => submitControlledInput(ctx, store, reflow, sessionId),
  }
}

describe('per-item guidance on the controlled submit path', () => {
  it('sends without the hint by default and with it when the preference is on', async () => {
    const h = makeSendHarness()
    h.addQuotes(2)
    expect(await h.send()).toBe(true)
    expect(h.submitted[0]).toContain(`<guidance>${t('protocolGuidance')}</guidance>`)
    expect(h.submitted[0]).not.toContain(t('perItemHint', { n: 2 }))

    setPerItemPreferred(true)
    h.addQuotes(2)
    expect(await h.send()).toBe(true)
    expect(h.submitted[1]).toContain(`<guidance>${t('protocolGuidance')} ${t('perItemHint', { n: 2 })}</guidance>`)

    // The persisted preference keeps applying to later batches.
    h.addQuotes(2)
    expect(await h.send()).toBe(true)
    expect(h.submitted[2]).toContain(t('perItemHint', { n: 2 }))
  })

  it('does not inject for a single annotation even when the preference is on', async () => {
    setPerItemPreferred(true)
    const h = makeSendHarness()
    h.addQuotes(1)
    expect(await h.send()).toBe(true)
    expect(h.submitted[0]).toContain('<reference type="annotation" index="1"')
    expect(h.submitted[0]).not.toContain('本消息含')
  })

  it('applies an armed one-shot override to exactly one real send attempt', async () => {
    const h = makeSendHarness()
    h.addQuotes(2)
    armPerItemOnce()
    expect(await h.send()).toBe(true)
    expect(h.submitted[0]).toContain(t('perItemHint', { n: 2 }))
    expect(perItemOnceArmed()).toBe(false)
    expect(localStorage.getItem(PER_ITEM_STORAGE_KEY)).toBeNull()

    h.addQuotes(2)
    expect(await h.send()).toBe(true)
    expect(h.submitted[1]).toContain(`<guidance>${t('protocolGuidance')}</guidance>`)
    expect(h.submitted[1]).not.toContain('本消息含')
  })

  it('resets the one-shot override after a rejected send attempt', async () => {
    const h = makeSendHarness()
    h.addQuotes(2)
    h.rejectNextSend()
    armPerItemOnce()
    expect(await h.send()).toBe(false)
    expect(h.submitted[0]).toContain(t('perItemHint', { n: 2 }))
    expect(perItemOnceArmed()).toBe(false)
    expect(h.store.getSubmission('s1').error).toBeTruthy()

    expect(await h.send()).toBe(true)
    expect(h.submitted[1]).toContain(`<guidance>${t('protocolGuidance')}</guidance>`)
    expect(h.submitted[1]).not.toContain('本消息含')
  })
})
