import { describe, expect, it } from 'vitest'
import * as kit from './kit'

// Every kit component module: uikit/src/ui/<Name>/<Name>.{ts,tsx}.
// Kit tests stay out of the glob: eager-importing them would register their
// suites inside this file.
const modules = Object.fromEntries(
  Object.entries(
    import.meta.glob<Record<string, unknown>>(
      ['../../uikit/src/ui/*/*.{ts,tsx}', '!**/*.test.{ts,tsx}'],
      {
        eager: true,
      },
    ),
  ).filter(([file]) => {
    const [folder, name] = file.split('/').slice(-2)
    return name?.replace(/\.tsx?$/, '') === folder
  }),
)

describe('polka kit door', () => {
  it('covers all 43 kit component modules', () => {
    expect(Object.keys(modules)).toHaveLength(43)
  })

  it('re-exports exactly the runtime exports of the kit components', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kit).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kit[name as keyof typeof kit], name).toBe(value)
    }
  })
})
