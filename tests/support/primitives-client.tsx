/** Test-only stand-ins for the 0.4 browser-module primitives bundle.
 * The real `/client` entry registers itself with DSH's ModuleLoader and uses
 * chunked browser assets, so Vitest maps the bare import here. Component
 * contracts remain type-checked against the actual 0.4 declarations. */
import type { ReactElement, ReactNode } from 'react'

export function Tooltip({ children }: { children: ReactNode }): ReactNode {
  return children
}

export function MarkdownText({ text }: { text: string }): ReactElement {
  return <span>{text}</span>
}

export function Toast({ text }: { text: string; onDone?: () => void }): ReactElement {
  return <div>{text}</div>
}

export function Switch({ checked, onChange, label, disabled, title, className }: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  title?: string
  className?: string
}): ReactElement {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} title={title}
    className={className} disabled={disabled} onClick={() => { onChange(!checked) }} />
}

export async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard !== undefined) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* fall through */ }
  return false
}

const EmptyIcon = (): null => null

export const IconNewChatOutlineRegular = EmptyIcon
export const IconCheckOutlineRegular = EmptyIcon
export const IconCopyOutlineRegular = EmptyIcon
export const IconListPenOutlineRegular = EmptyIcon
export const IconEditOutlineRegular = EmptyIcon
export const IconTrashOutlineRegular = EmptyIcon
export const IconPlayOutlineRegular = EmptyIcon
export const IconCordisPluginOutlineRegular = EmptyIcon
export const IconBranchOutlineRegular = EmptyIcon
export const IconShareOutlineRegular = EmptyIcon
export const IconChevronDownOutlineRegular = EmptyIcon
export const IconCloseOutlineRegular = EmptyIcon
export const IconRightUpOutlineRegular = EmptyIcon
export const IconSearchOutlineRegular = EmptyIcon
export const IconGlobeOutlineRegular = EmptyIcon
export const IconCodeOutlineRegular = EmptyIcon
export const IconChecklistOutlineRegular = EmptyIcon
export const IconThinkOutlineRegular = EmptyIcon
export const IconInspectOutlineRegular = EmptyIcon
export const IconPaperclipOutlineRegular = EmptyIcon
export const IconStopFillRegular = EmptyIcon
export const IconSendOutlineRegular = EmptyIcon
export const IconWarningOutlineRegular = EmptyIcon
export const IconQuestionOutlineRegular = EmptyIcon
