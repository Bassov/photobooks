import { describe, expect, it } from 'vitest'
import { BASE } from '../kitSample'
import { FIRST_RUN_PRINTS } from './prints'

// The kit's own value (Designer Spec rd-prod-w1 §5): read through a glob so the
// demo module stays out of the product's import graph.
const kit = Object.values(
  import.meta.glob<{ PRINTS: readonly unknown[] }>(
    '../../../uikit/src/start/demo/library.ts',
    { eager: true },
  ),
)[0]

describe('first-run prints', () => {
  it('equal the kit demo prints (address, tone, ratio, place)', () => {
    expect(kit?.PRINTS).toBeDefined()
    expect(FIRST_RUN_PRINTS).toEqual(kit?.PRINTS)
  })

  it('are the sample photos 03, 11 and 08 at 640 from the sample host', () => {
    expect(FIRST_RUN_PRINTS.map((p) => p.src)).toEqual(
      ['03', '11', '08'].map((id) => `${BASE}${id}-640.webp`),
    )
    expect(BASE.startsWith('https://')).toBe(true)
  })
})
