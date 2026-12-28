import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as icons from '../src/client/host/icons.ts'
import { resolveIcon } from '../src/client/host/icons.ts'

const require = createRequire(import.meta.url)
const Modern = () => null
const Legacy = () => null

describe('resolveIcon', () => {
  it('优先选择 weight 命名导出', () => {
    expect(resolveIcon({ Modern, Legacy }, 'Modern', 'Legacy')).toBe(Modern)
  })

  it('在缺少 weight 导出时回退到 legacy 名称', () => {
    expect(resolveIcon({ Legacy }, 'Modern', 'Legacy')).toBe(Legacy)
  })

  it('导出都缺席时返回空图标组件而非 undefined', () => {
    expect(resolveIcon({}, 'Modern', 'Legacy')).toBeTypeOf('function')
  })

  it('24 个映射都指向 0.4 primitives 的 Regular 图标导出', () => {
    const mapped = Object.entries(icons).filter(([name]) => name.startsWith('Icon'))
    expect(mapped).toHaveLength(24)
    for (const [, component] of mapped) expect(component).toBeTypeOf('function')

    const pkgDir = dirname(require.resolve('@deepseek-ai/dsh-client-ui-primitives/package.json'))
    const declarations = readFileSync(join(pkgDir, 'lib/types/client/icons/index.d.ts'), 'utf8')
    const source = readFileSync(join(process.cwd(), 'src/client/host/icons.ts'), 'utf8')
    const modernNames = [...source.matchAll(/icon\('([^']+)',/g)].map(match => match[1]!)
    expect(modernNames).toHaveLength(24)
    for (const name of modernNames) {
      expect(declarations).toContain(`export declare const ${name}:`)
    }
  })
})
