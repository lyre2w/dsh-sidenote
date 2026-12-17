import z from '@deepseek-ai/schemastery'

/** Live presentation preference stored in the host's profile document. */
export const Config = z.object({
  showHeaderButton: z.boolean().default(true).volatile(),
  hideNativeQuote: z.boolean().default(true).volatile(),
  showSideChatNote: z.boolean().default(true).volatile(),
  hideSideSessions: z.boolean().default(false).volatile(),
  finalRepliesDefaultAttempted: z.boolean().default(false).volatile(),
})
