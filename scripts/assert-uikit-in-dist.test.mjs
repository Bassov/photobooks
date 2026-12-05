import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkUikitInDist, main } from './assert-uikit-in-dist.mjs'

function dist(files) {
  const d = mkdtempSync(join(tmpdir(), 'uikit-dist-'))
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(join(d, rel, '..'), { recursive: true })
    writeFileSync(join(d, rel), body)
  }
  return d
}

const NEXT = {
  'uikit/next/index.html': '<script defer src="./assets/kit.js"></script>',
  'uikit/next/assets/kit.js': '',
  'uikit/next/fonts/OFL-SchibstedGrotesk.txt': 'SIL OPEN FONT LICENSE',
}
const OLD = {
  'uikit/index.html': '<script src="./assets/kit.js"></script>',
  'uikit/assets/kit.js': '',
}
const without = (files, key) =>
  Object.fromEntries(Object.entries(files).filter(([k]) => k !== key))

describe('checkUikitInDist', () => {
  it('passes when dist/uikit has the kit index and bundle', () => {
    const d = dist({
      'uikit/index.html': '<script src="./assets/kit.js"></script>',
      'uikit/assets/kit.js': '',
      ...NEXT,
    })
    expect(checkUikitInDist(d)).toBeNull()
  })
  it('fails when the new kit is missing from dist/uikit/next', () => {
    expect(checkUikitInDist(dist(OLD))).toMatch(
      /missing .*uikit.*next.*index\.html/,
    )
  })
  it('fails when the new kit index does not load its bundle', () => {
    const d = dist({
      ...OLD,
      ...NEXT,
      'uikit/next/index.html': '<script src="/assets/index-x.js"></script>',
    })
    expect(checkUikitInDist(d)).toMatch(/next.*does not load the kit bundle/)
  })
  it('fails when the new kit bundle file is missing', () => {
    const d = dist({ ...OLD, ...without(NEXT, 'uikit/next/assets/kit.js') })
    expect(checkUikitInDist(d)).toMatch(/missing .*next.*kit\.js/)
  })
  it('fails when the font licence is not beside the new kit fonts', () => {
    const d = dist({
      ...OLD,
      ...without(NEXT, 'uikit/next/fonts/OFL-SchibstedGrotesk.txt'),
    })
    expect(checkUikitInDist(d)).toMatch(/missing .*OFL-SchibstedGrotesk\.txt/)
  })
  it('fails when dist/uikit is missing (app SPA fallback would serve /uikit/)', () => {
    const d = dist({ 'index.html': '<title>Photobooks</title>' })
    expect(checkUikitInDist(d)).toMatch(/missing .*uikit.*index\.html/)
  })
  it('fails when dist/uikit/index.html is not the kit', () => {
    const d = dist({
      'uikit/index.html': '<script src="/assets/index-x.js"></script>',
    })
    expect(checkUikitInDist(d)).toMatch(/does not load the kit bundle/)
  })
  it('fails when the kit bundle file is missing', () => {
    const d = dist({
      'uikit/index.html': '<script src="./assets/kit.js"></script>',
    })
    expect(checkUikitInDist(d)).toMatch(/missing .*kit\.js/)
  })
  it('main returns 0 for a good dist and 1 for a missing kit', () => {
    const ok = dist({
      'uikit/index.html': '<script src="./assets/kit.js"></script>',
      'uikit/assets/kit.js': '',
      ...NEXT,
    })
    expect(main(ok)).toBe(0)
    expect(main(dist({ 'index.html': '' }))).toBe(1)
  })
})
