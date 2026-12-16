import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { TS_COLOUR_BASELINE } from './check-css-tokens.baseline.mjs'
import {
  MUTED_FOREGROUND_LIGHT_AA,
  TS_COLOUR_EXEMPT,
  checkCssTokens,
  checkMutedForegroundAa,
  checkTsColours,
  findCssTokenViolations,
  findTsColourHits,
  isProductTsSource,
  isTsColourExempt,
  readMutedForegroundLight,
  staleTsColourBaseline,
} from './check-css-tokens.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const chrome = path.join(ROOT, 'src', 'editor', 'EditorShell.css')

describe('findCssTokenViolations', () => {
  it('allows token references', () => {
    const css = `.x { color: var(--foreground); font-size: var(--text-sm); border-radius: var(--radius-sm); }`
    expect(findCssTokenViolations(chrome, css)).toEqual([])
  })

  it('flags raw hex and font-size', () => {
    const css = `.x { color: #ff0000; font-size: 14px; }`
    const hits = findCssTokenViolations(chrome, css)
    expect(hits.some((h) => h.rule === 'color')).toBe(true)
    expect(hits.some((h) => h.rule === 'font-size')).toBe(true)
  })

  it('skips token file path', () => {
    const tokens = path.join(ROOT, 'styles', 'tokens.css')
    const css = `:root { --x: #fff; font-size: 12px; }`
    expect(findCssTokenViolations(tokens, css)).toEqual([])
  })
})

describe('checkCssTokens', () => {
  // Parses every product TS file: slow under a loaded pre-push.
  it('reports no violations on the product tree', { timeout: 60_000 }, () => {
    expect(checkCssTokens(ROOT)).toEqual([])
    expect(staleTsColourBaseline(ROOT, TS_COLOUR_BASELINE)).toEqual([])
  })
})

describe('TS colour scan', () => {
  it('flags raw colours in string and template literals', () => {
    const src = [
      "const a = '#123456'",
      'const b = `color: rgb(1 2 3 / .5); ${x} border: 1px solid #abc`',
      'const c = <div className="bg-[#ABCDEF]" />',
    ].join('\n')
    expect(findTsColourHits('src/editor/X.tsx', src)).toEqual([
      '#123456',
      'rgb(',
      '#abc',
      '#ABCDEF',
    ])
  })

  it('passes tokens, ids and non-colour hashes', () => {
    const src = [
      "const a = 'var(--foreground)'",
      "const b = 'bg-field text-muted-foreground'",
      "const c = '#/feature/x' + '#title' + '&#x2014;'",
    ].join('\n')
    expect(findTsColourHits('src/editor/X.ts', src)).toEqual([])
  })

  it('ignores comments and identifiers', () => {
    const src = [
      '// old value #123456',
      '/* rgb(0 0 0) */',
      'const rgb = (r: number) => r',
      'const v = rgb(1)',
    ].join('\n')
    expect(findTsColourHits('src/editor/X.ts', src)).toEqual([])
  })

  it('exempts book / output paths and skips tests', () => {
    expect(isTsColourExempt('src/render/paintSpread.ts')).toBe(true)
    expect(isTsColourExempt('src/core/cover.ts')).toBe(true)
    expect(isTsColourExempt('src/core/coverExtra.ts')).toBe(false)
    // the Cover bar's swatches only, not the rest of its screen
    expect(isTsColourExempt('src/polka/cover/colours.ts')).toBe(true)
    expect(isTsColourExempt('src/polka/cover/CoverScreen.tsx')).toBe(false)
    expect(isTsColourExempt('src/editor/editorChromeTokens.ts')).toBe(false)
    for (const e of TS_COLOUR_EXEMPT) expect(e.reason.length).toBeGreaterThan(0)
    expect(isProductTsSource('src/editor/A.tsx')).toBe(true)
    expect(isProductTsSource('src/editor/A.test.tsx')).toBe(false)
    expect(isProductTsSource('src/editor/a.test-helpers.ts')).toBe(false)
    expect(isProductTsSource('src/core/testing/fixtures.ts')).toBe(false)
    expect(isProductTsSource('src/vite-env.d.ts')).toBe(false)
    expect(isProductTsSource('src/editor/A.css')).toBe(false)
  })

  describe('on a fixture tree', () => {
    // Outside the repo so eslint / tsc never pick the fixture .ts files up.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-colour-'))
    afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }))
    const write = (rel, text) => {
      const abs = path.join(tmp, rel)
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      fs.writeFileSync(abs, text, 'utf8')
    }
    write(
      'src/editor/chrome.ts',
      "export const A = '#123456'\nexport const B = 'rgb(0 0 0)'\n",
    )
    write('src/render/paint.ts', "export const P = '#ffffff'\n")
    write('src/editor/chrome.test.ts', "export const T = '#000000'\n")
    write('src/editor/clean.ts', "export const C = 'var(--foreground)'\n")

    it('fails a chrome file without a baseline and passes exempt / test files', () => {
      const hits = checkTsColours(tmp, {})
      expect(hits).toHaveLength(1)
      expect(hits[0]).toMatchObject({
        file: 'src/editor/chrome.ts',
        rule: 'ts-colour',
      })
      expect(hits[0]?.match).toContain('#123456')
    })

    it('enforces the baseline as a ceiling', () => {
      expect(checkTsColours(tmp, { 'src/editor/chrome.ts': 2 })).toEqual([])
      expect(
        checkTsColours(tmp, { 'src/editor/chrome.ts': 1 })[0]?.match,
      ).toMatch(/^2 raw colours > baseline 1/)
    })

    it('reports baseline entries above the current count', () => {
      expect(
        staleTsColourBaseline(tmp, {
          'src/editor/chrome.ts': 3,
          'src/editor/clean.ts': 1,
          'src/editor/gone.ts': 0,
        }),
      ).toEqual(['src/editor/chrome.ts: 2 < 3', 'src/editor/clean.ts: 0 < 1'])
    })

    it('feeds checkCssTokens', () => {
      const rules = checkCssTokens(tmp, {}).map((v) => v.rule)
      expect(rules).toContain('ts-colour')
      expect(
        checkCssTokens(tmp, { 'src/editor/chrome.ts': 2 }).map((v) => v.rule),
      ).not.toContain('ts-colour')
    })
  })
})

describe('muted-foreground AA lock', () => {
  it('reads the first --muted-foreground hex', () => {
    expect(
      readMutedForegroundLight(
        ':root { --muted-foreground: #535152; } .other { --muted-foreground: #9a968f; }',
      ),
    ).toBe('#535152')
    expect(readMutedForegroundLight('.x { color: red; }')).toBeNull()
  })

  it('accepts the product tokens.css light muted-foreground', () => {
    expect(checkMutedForegroundAa(ROOT)).toEqual([])
    expect(MUTED_FOREGROUND_LIGHT_AA).toBe('#535152')
  })

  it('flags a lighter muted-foreground that would break AA', () => {
    const tmp = path.join(ROOT, '.cache', 'muted-fg-aa-fixture')
    fs.mkdirSync(path.join(tmp, 'styles'), { recursive: true })
    fs.writeFileSync(
      path.join(tmp, 'styles', 'tokens.css'),
      ':root { --muted-foreground: #74716b; }\n',
      'utf8',
    )
    const hits = checkMutedForegroundAa(tmp)
    expect(hits).toHaveLength(1)
    expect(hits[0]?.rule).toBe('muted-foreground-aa')
  })

  it('flags a missing tokens.css tree', () => {
    const tmp = path.join(ROOT, '.cache', 'muted-fg-aa-missing')
    fs.rmSync(tmp, { recursive: true, force: true })
    fs.mkdirSync(tmp, { recursive: true })
    const hits = checkMutedForegroundAa(tmp)
    expect(hits[0]?.match).toBe('missing tokens.css')
  })

  it('flags tokens.css without --muted-foreground', () => {
    const tmp = path.join(ROOT, '.cache', 'muted-fg-aa-empty')
    fs.mkdirSync(path.join(tmp, 'styles'), { recursive: true })
    fs.writeFileSync(
      path.join(tmp, 'styles', 'tokens.css'),
      ':root { --foreground: #1f1e1c; }\n',
      'utf8',
    )
    const hits = checkMutedForegroundAa(tmp)
    expect(hits[0]?.match).toBe('missing --muted-foreground')
  })
})
