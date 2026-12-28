import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      // 0.4 ships primitives' UI as a browser ModuleLoader bundle under `/client`;
      // unit tests substitute a plain React stand-in with the same typed surface.
      '@deepseek-ai/dsh-client-ui-primitives/client': fileURLToPath(new URL('./tests/support/primitives-client.tsx', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.spec.{ts,tsx}'],
    setupFiles: ['./tests/setup.ts'],
    environment: 'node',
    server: {
      deps: {
        // 0.3-era inlining hint retained for the plain package entry used by type-only imports.
        inline: ['@deepseek-ai/dsh-client-ui-primitives'],
      },
    },
  },
})
