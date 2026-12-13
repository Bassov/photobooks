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

const KIT = {
  'uikit/index.html': '<script defer src="./assets/kit.js"></script>',
  'uikit/assets/kit.js': '',
  'uikit/fonts/OFL-SchibstedGrotesk.txt': 'SIL OPEN FONT LICENSE',
}
const ARCHIVE = {
  'uikit/archive/index.html': '<script src="./assets/kit.js"></script>',
  'uikit/archive/assets/kit.js': '',
}
const FORWARD_JS =
  'location.replace("../index.html" + location.search + location.hash)'
const FORWARDER = {
  'uikit/next/index.html': '<script src="./forward.js"></script>',
  'uikit/next/forward.js': FORWARD_JS,
}
const ALL = { ...KIT, ...ARCHIVE, ...FORWARDER }
const without = (files, key) =>
  Object.fromEntries(Object.entries(files).filter(([k]) => k !== key))

describe('checkUikitInDist', () => {
  it('passes with the kit at the root, the archive and the forwarder', () => {
    expect(checkUikitInDist(dist(ALL))).toBeNull()
  })
  it('fails when dist/uikit is missing (app SPA fallback would serve /uikit/)', () => {
    const d = dist({ 'index.html': '<title>Photobooks</title>' })
    expect(checkUikitInDist(d)).toMatch(/missing .*uikit.index\.html/)
  })
  it('fails when dist/uikit/index.html is not the kit', () => {
    const d = dist({
      ...ALL,
      'uikit/index.html': '<script src="/assets/index-x.js"></script>',
    })
    expect(checkUikitInDist(d)).toMatch(
      /uikit.index\.html does not load the kit bundle/,
    )
  })
  it('fails when the kit bundle file is missing', () => {
    const d = dist(without(ALL, 'uikit/assets/kit.js'))
    expect(checkUikitInDist(d)).toMatch(/missing .*uikit.assets.kit\.js/)
  })
  it('fails when the font licence is not beside the kit fonts', () => {
    const d = dist(without(ALL, 'uikit/fonts/OFL-SchibstedGrotesk.txt'))
    expect(checkUikitInDist(d)).toMatch(/missing .*OFL-SchibstedGrotesk\.txt/)
  })
  it('fails when the archive is missing', () => {
    const d = dist({ ...KIT, ...FORWARDER })
    expect(checkUikitInDist(d)).toMatch(/missing .*archive.index\.html/)
  })
  it('fails when the archive index does not load its bundle', () => {
    const d = dist({
      ...ALL,
      'uikit/archive/index.html': '<script src="/assets/index-x.js"></script>',
    })
    expect(checkUikitInDist(d)).toMatch(/archive.*does not load the kit bundle/)
  })
  it('fails when the archive bundle file is missing', () => {
    const d = dist(without(ALL, 'uikit/archive/assets/kit.js'))
    expect(checkUikitInDist(d)).toMatch(/missing .*archive.assets.kit\.js/)
  })
  it('fails when the forwarder at next/ is missing', () => {
    const d = dist({ ...KIT, ...ARCHIVE })
    expect(checkUikitInDist(d)).toMatch(/missing .*next.index\.html/)
  })
  it('fails when next/ still holds a kit build, not the forwarder', () => {
    const d = dist({
      ...ALL,
      'uikit/next/index.html': '<script src="./assets/kit.js"></script>',
    })
    expect(checkUikitInDist(d)).toMatch(/next.index\.html loads a kit bundle/)
  })
  it.each([
    `<script>${FORWARD_JS}</script>`,
    `<script type="text/javascript">${FORWARD_JS}</script>`,
    `<SCRIPT data-src="x">${FORWARD_JS}</SCRIPT>`,
    `<script src="./forward.js"></script><script>${FORWARD_JS}</script>`,
  ])(
    'fails when the forwarder script is inline (blocked by script-src self): %s',
    (html) => {
      const d = dist({ ...ALL, 'uikit/next/index.html': html })
      expect(checkUikitInDist(d)).toMatch(
        /next.index\.html has an inline <script>/,
      )
    },
  )
  it('passes a forwarder that loads its script by src, attributes in any order', () => {
    const d = dist({
      ...ALL,
      'uikit/next/index.html': '<script defer src="./forward.js"></script>',
    })
    expect(checkUikitInDist(d)).toBeNull()
  })
  it('fails when next/forward.js is missing', () => {
    const d = dist(without(ALL, 'uikit/next/forward.js'))
    expect(checkUikitInDist(d)).toMatch(/missing .*next.forward\.js/)
  })
  it('main returns 0 for a good dist and 1 for a missing kit', () => {
    expect(main(dist(ALL))).toBe(0)
    expect(main(dist({ 'index.html': '' }))).toBe(1)
  })
})
