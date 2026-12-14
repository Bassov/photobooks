import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as kitSample from './kitSample'

// The two modules the door opens (a glob, so the test itself stays off uikit/).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/sample/thailand.data.ts',
    '../../uikit/src/sample/photos.ts',
  ],
  { eager: true },
)

/** Every file under src/, as text (tests included). */
const SOURCES = Object.fromEntries(
  readdirSync('src', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = join(entry.parentPath, entry.name)
      return [file, readFileSync(file, 'utf8')]
    }),
)

describe('polka kit sample door', () => {
  it('re-exports exactly the runtime exports of the two sample modules', () => {
    expect(Object.keys(modules)).toHaveLength(2)
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitSample).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitSample[name as keyof typeof kitSample], name).toBe(value)
    }
    expect(kitSample.PHOTOS).toHaveLength(91)
  })

  it('keeps the host in the kit: no file of src/ or public/ names it', () => {
    const host = new URL(kitSample.BASE).host
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100)
    const naming = Object.entries(SOURCES)
      .filter(([, text]) => text.includes(host))
      .map(([file]) => file)
    expect(naming).toEqual([])
    // _headers names the origin only (step 2), never the path
    const headers = readFileSync('public/_headers', 'utf8')
    expect(headers).not.toContain(kitSample.BASE)
  })
})
