import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BOOK_FACE_ALLOW,
  DOORS_FILE,
  DOOR_DATA,
  KIT_CSS,
  KIT_CSS_IMPORTS,
  KIT_START_TS,
  KIT_TS,
  SHELF_KIT_CSS,
  SHELF_KIT_CSS_IMPORTS,
  START_EXTRAS,
  checkClosedDoor,
  checkPolkaFile,
  checkPolkaTree,
  doorLine,
  findingHint,
  formatFinding,
  importClosure,
  main,
  readKitTokens,
  readStartFolders,
  readUiFolders,
  startDoorLine,
} from './check-polka-tree.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const {
  sample,
  frame,
  book,
  finish,
  cover,
  settings,
  kitShelf,
  shelf,
  design,
  masters,
} = DOOR_DATA
const [KIT_SAMPLE_TS, SAMPLE_MODULES] = [sample.door, sample.modules]
const [KIT_FRAME_TS, FRAME_MODULES] = [frame.door, frame.modules]
const [KIT_BOOK_TS, BOOK_MODULES] = [book.door, book.modules]
const [KIT_FINISH_TS, FINISH_MODULES] = [finish.door, finish.modules]
const FINISH_PICKS = finish.picks ?? []
const [KIT_COVER_TS, COVER_MODULES] = [cover.door, cover.modules]
const [KIT_SETTINGS_TS, SETTINGS_MODULES] = [settings.door, settings.modules]
const [KIT_SHELF_TS, KIT_SHELF_MODULES] = [kitShelf.door, kitShelf.modules]
const [SHELF_KIT_TS, SHELF_MODULES] = [shelf.door, shelf.modules]
const [KIT_DESIGN_TS, DESIGN_MODULES] = [design.door, design.modules]
const [KIT_MASTERS_TS, MASTERS_MODULES] = [masters.door, masters.modules]
const MASTERS_HELD_BACK = masters.heldBack
const ctx = {
  uiFolders: ['Badge', 'Button'],
  startFolders: ['BookTile', 'StartBar'],
  kitTokens: new Set(['--ink', '--paper', '--font-ui']),
}
const screen = 'src/polka/screens/welcome.tsx'
const sheet = 'src/polka/NotRebuilt.css'

/** @param {string} rel @param {string} text */
const rules = (rel, text) => checkPolkaFile(rel, text, ctx).map((f) => f.rule)

/** @type {string[]} */
const temps = []
afterEach(() => {
  for (const t of temps.splice(0))
    fs.rmSync(t, { recursive: true, force: true })
  vi.restoreAllMocks()
})

/** A repo root with a two-component kit and the given tree files. @param {Record<string, string>} files */
function tmpRoot(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'polka-tree-'))
  temps.push(root)
  for (const name of ['Badge', 'Button']) {
    fs.mkdirSync(path.join(root, 'uikit', 'src', 'ui', name), {
      recursive: true,
    })
  }
  for (const name of ['BookTile', 'StartBar', 'demo', 'scenarios']) {
    fs.mkdirSync(path.join(root, 'uikit', 'src', 'start', name), {
      recursive: true,
    })
  }
  fs.writeFileSync(path.join(root, 'uikit', 'src', 'ui', 'README.md'), '# kit')
  fs.mkdirSync(path.join(root, 'uikit', 'src', 'styles'), { recursive: true })
  fs.writeFileSync(
    path.join(root, 'uikit', 'src', 'styles', 'tokens.css'),
    ':root { --ink: #000; /* --not-a-token: 1 */ --paper: #fff; }',
  )
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
    fs.writeFileSync(path.join(root, rel), text)
  }
  return root
}

const goodDoor = `${doorLine('Badge')}\n${doorLine('Button')}\n`
const extraLines = START_EXTRAS.map(
  (m) => `export * from '../../uikit/src/${m}'`,
)
const sampleLines = SAMPLE_MODULES.map(
  (m) => `export * from '../../uikit/src/${m}'`,
)
const goodSampleDoor = `${sampleLines.join('\n')}\n`
/** @param {readonly string[]} mods */
const doorOf = (mods) =>
  `${mods.map((m) => `export * from '../../uikit/src/${m}'`).join('\n')}\n`
const goodFrameDoor = doorOf(FRAME_MODULES)
const goodBookDoor = doorOf(BOOK_MODULES)
const goodFinishDoor = `${doorOf(FINISH_MODULES)}${FINISH_PICKS.join('\n')}\n`
const goodCoverDoor = doorOf(COVER_MODULES)
const goodSettingsDoor = doorOf(SETTINGS_MODULES)
const goodShelfDoor = doorOf(SHELF_MODULES)
const goodDesignDoor = doorOf(DESIGN_MODULES)
const goodKitShelfDoor = doorOf(KIT_SHELF_MODULES)
const goodMastersDoor = doorOf(MASTERS_MODULES)
/** A stand-in file for every closed module. */
const closedStandIns = Object.fromEntries(
  [
    ...FRAME_MODULES,
    ...BOOK_MODULES,
    ...FINISH_MODULES,
    ...COVER_MODULES,
    ...SETTINGS_MODULES,
    ...SHELF_MODULES,
    ...DESIGN_MODULES,
    ...KIT_SHELF_MODULES,
    ...MASTERS_MODULES,
  ].map((m) => [`uikit/src/${m}.tsx`, 'export const part = 1\n']),
)
const goodStartDoor = [
  startDoorLine('BookTile'),
  startDoorLine('StartBar'),
  ...extraLines,
  '',
].join('\n')
/** Every door, each holding its good lines. */
const goodDoors = {
  [KIT_TS]: goodDoor,
  [KIT_START_TS]: goodStartDoor,
  [KIT_SAMPLE_TS]: goodSampleDoor,
  [KIT_FRAME_TS]: goodFrameDoor,
  [KIT_BOOK_TS]: goodBookDoor,
  [KIT_FINISH_TS]: goodFinishDoor,
  [KIT_COVER_TS]: goodCoverDoor,
  [KIT_SETTINGS_TS]: goodSettingsDoor,
  [KIT_SHELF_TS]: goodKitShelfDoor,
  [SHELF_KIT_TS]: goodShelfDoor,
  [KIT_DESIGN_TS]: goodDesignDoor,
  [KIT_MASTERS_TS]: goodMastersDoor,
}

describe('T1 door', () => {
  it('fails on uikit/ imported past the doors', () => {
    expect(
      rules(
        screen,
        "import { Button } from '../../../uikit/src/ui/Button/Button'",
      ),
    ).toEqual(['T1 door'])
    expect(
      rules(sheet, "@import '../../uikit/src/styles/tokens.css';"),
    ).toEqual(['T1 door'])
  })

  it('passes components taken from the door', () => {
    expect(rules(screen, "import { Button } from '../kit'")).toEqual([])
    expect(rules(KIT_TS, goodDoor)).toEqual([])
    expect(
      rules(KIT_CSS, KIT_CSS_IMPORTS.map((s) => `@import '${s}';`).join('\n')),
    ).toEqual([])
  })

  it('fails on a door line that is foreign, twice, out of order or missing', () => {
    const findings = (text) =>
      checkPolkaFile(KIT_TS, text, ctx).map((f) => f.detail)
    expect(findings(`${goodDoor}export const x = 1\n`)).toEqual([
      'not a door line: export const x = 1',
    ])
    expect(findings(`${goodDoor}${doorLine('Button')}\n`)).toEqual([
      `twice: ${doorLine('Button')}`,
    ])
    expect(findings(`${doorLine('Button')}\n${doorLine('Badge')}\n`)).toEqual([
      `out of folder order: ${doorLine('Button')}`,
    ])
    expect(findings(`${doorLine('Badge')}\n`)).toEqual([
      'no line for uikit/src/ui/Button',
    ])
  })

  it('takes kitSample.ts as a third door with its own list', () => {
    const findings = (text) =>
      checkPolkaFile(KIT_SAMPLE_TS, text, ctx).map((f) => f.detail)
    expect(findings(goodSampleDoor)).toEqual([])
    expect(SAMPLE_MODULES).toEqual(['sample/thailand.data', 'sample/photos'])
    expect(findings(`${sampleLines[0]}\n`)).toEqual([
      'no line for uikit/src/sample/photos',
    ])
    expect(findings(`${sampleLines[1]}\n${sampleLines[0]}\n`)).toEqual([
      `out of folder order: ${sampleLines[1]}`,
    ])
    expect(findings(`${goodSampleDoor}${doorLine('Badge')}\n`)).toEqual([
      `not a door line: ${doorLine('Badge')}`,
    ])
    // the sample door may import uikit/; no other file may
    expect(rules(KIT_SAMPLE_TS, goodSampleDoor)).toEqual([])
    expect(
      rules(screen, "export * from '../../../uikit/src/sample/photos'"),
    ).toEqual(['T1 door'])
  })

  it('takes kitStart.ts as a second door with its own list', () => {
    const findings = (text) =>
      checkPolkaFile(KIT_START_TS, text, ctx).map((f) => f.detail)
    expect(findings(goodStartDoor)).toEqual([])
    expect(START_EXTRAS).toHaveLength(7)
    // a Start folder with no line fails
    expect(
      findings(goodStartDoor.replace(`${startDoorLine('StartBar')}\n`, '')),
    ).toEqual(['no line for uikit/src/start/StartBar'])
    // the ui door's lines are not this door's
    expect(findings(`${goodStartDoor}${doorLine('Badge')}\n`)).toEqual([
      `not a door line: ${doorLine('Badge')}`,
    ])
    // the extras come after the folders
    expect(
      findings(
        [
          extraLines[0],
          startDoorLine('BookTile'),
          startDoorLine('StartBar'),
          ...extraLines.slice(1),
        ].join('\n'),
      ),
    ).toEqual([`out of folder order: ${extraLines[0]}`])
  })

  it('fails on a kit stylesheet the door does not open', () => {
    expect(rules(KIT_CSS, "@import '../../uikit/src/kit/kit.css';")).toEqual([
      'T1 door',
    ])
  })
})

describe('T2 no Tailwind', () => {
  it('fails on Tailwind classes, packages and directives', () => {
    expect(rules(screen, '<div className="flex gap-2" />')).toEqual([
      'T2 no Tailwind',
      'T2 no Tailwind',
    ])
    expect(rules(screen, "<div className={on ? 'po-a' : 'hidden'} />")).toEqual(
      ['T2 no Tailwind'],
    )
    expect(rules(screen, "import clsx from 'clsx'")).toEqual(['T2 no Tailwind'])
    expect(rules(screen, "import { twMerge } from 'tailwind-merge'")).toEqual([
      'T2 no Tailwind',
    ])
    expect(rules(sheet, '.po-a { @apply flex; }')).toEqual(['T2 no Tailwind'])
    expect(rules(sheet, '.po-a .grid > .is-on { color: var(--ink); }')).toEqual(
      ['T2 no Tailwind'],
    )
  })

  it('passes pk-, po- and is- classes', () => {
    expect(
      rules(screen, "<div className={`po-x ${on ? 'is-on' : ''}`} />"),
    ).toEqual([])
    expect(rules(screen, "<div className='pk-btn po-y' />")).toEqual([])
    expect(rules(screen, '<div className={`po-x-${size} ${cls}`} />')).toEqual(
      [],
    )
    expect(
      rules(
        sheet,
        '/* .flex is fine in a comment */\n@media (min-width: 600px) { .po-a[data-x=".y"], .pk-b:is(.is-on) { color: var(--ink); } }',
      ),
    ).toEqual([])
  })
})

describe('T3 one size', () => {
  it('fails on the interface size names', () => {
    expect(
      rules(sheet, '.po-a { zoom: 1.5; --ui-scale: 1; --app-dvh: 1px; }'),
    ).toEqual(['T3 one size', 'T3 one size', 'T3 one size'])
    expect(rules(screen, "import { uiScale } from '../../ui/uiScale'")).toEqual(
      ['T3 one size', 'T3 one size'],
    )
    expect(
      rules(
        screen,
        'const s = { zoom: 2 }; el.style.zoom = "1"; scaledOverlayRect()',
      ),
    ).toEqual(['T3 one size', 'T3 one size', 'T3 one size'])
  })

  it('passes a tree with no size machinery', () => {
    expect(rules(sheet, '.po-a { height: 100%; }')).toEqual([])
    expect(rules(screen, 'const zoomed = false')).toEqual([])
  })

  // Every interface spelling seen in the git history of the check (its regexes
  // `zoom:`, `.zoom`, `'zoom'`, and its cases) stays red, once per place.
  const hook = 'src/polka/screens/useSize.ts'
  const script = 'src/polka/screens/size.mjs'
  it.each([
    [sheet, '.po-a { zoom: 1.5; }', 1],
    [sheet, '.po-a { --ui-scale: 1; --app-dvh: 1px; --app-vw: 1px; }', 3],
    [screen, "import { uiScale } from '../../ui/uiScale'", 2],
    [screen, 'scaledOverlayRect()', 1],
    [screen, 'const s = { zoom: 2 }', 1],
    [screen, 'el.style.zoom = "1"', 1],
    [
      screen,
      'const s = { zoom: 2 }; el.style.zoom = "1"; scaledOverlayRect()',
      3,
    ],
    [screen, '<div style={{ zoom: 2 }} />', 1],
    [screen, '<div style={{ ...(on ? { zoom } : {}) }} />', 1],
    [screen, '<div labelStyle={{ zoom: 2 } as const} />', 1],
    [screen, "<div style={{ 'zoom': 2, transition: 'zoom 0.2s' }} />", 2],
    [screen, 'const style = { zoom: 2 }', 1],
    [screen, 'const s: CSSProperties = { zoom: 2 }', 1],
    [screen, 'const s = { zoom: 2 } satisfies React.CSSProperties', 1],
    [screen, 'const props = { style: { zoom: 2 } }', 1],
    [screen, "document.documentElement.style.zoom = '1.25'", 1],
    [screen, 'el?.style?.zoom', 1],
    [screen, "el.style['zoom'] = '2'", 1],
    [screen, "el.style.setProperty('zoom', '2')", 1],
    [screen, "el.style.cssText = 'zoom: 2'", 1],
    [screen, 'const z = getComputedStyle(el).zoom', 1],
    [screen, 'const s = el.style; s.zoom = "2"', 1],
    [screen, 'const { zoom } = el.style', 1],
    [screen, 'Object.assign(el.style, { zoom: 2 })', 1],
    [screen, 'el.style = { zoom: 2 }', 1],
    [screen, 'el.animate([{ zoom: 1 }, { zoom: 2 }], 200)', 2],
    [hook, 'const css = `.po-a { zoom: ${z}; }`', 1],
    [script, 'node.style.zoom = String(k)', 1],
  ])('red: %s %s', (rel, text, n) => {
    expect(rules(rel, text)).toEqual(Array(n).fill('T3 one size'))
  })

  // A photo's (crop's) zoom is book data, in product code and in tests.
  const test = 'src/polka/cover/CoverPhotoHost.test.tsx'
  it.each([
    [screen, 'const k = crop.zoom / 100'],
    [screen, 'const k = cover.crop?.zoom ?? 100'],
    [screen, "crop['zoom'] = 2"],
    [screen, 'const { x, y, zoom, turn } = crop'],
    [screen, 'setCoverCrop(b, { zoom: 200, x: 0, y: 0, turn: 0 })'],
    [screen, 'const next: Crop = { ...crop, zoom: 2 }'],
    [screen, 'const CROP = { zoom: 2, center: { x: 0.4, y: 0.5 } }'],
    [screen, 'const c = { zoom, center } satisfies Crop'],
    [screen, 'return { zoom, center: { x: 0.4, y: 0.5 } }'],
    [screen, '<ZoomItem zoom={photo.percent} onZoomChange={photo.zoomTo} />'],
    [screen, "const mode = 'zoom'"],
    [screen, '// el.style.zoom, zoom: 2'],
    [test, 'expect(cover.crop?.zoom).toBe(200)'],
    [test, "expect(screen.getByRole('slider', { name: 'Zoom' })).toBeTruthy()"],
  ])('green: %s %s', (rel, text) => {
    expect(rules(rel, text)).toEqual([])
  })
})

describe('T4 tokens', () => {
  it('fails on a variable that is not a kit token', () => {
    expect(rules(sheet, '.po-a { color: var(--background); }')).toEqual([
      'T4 tokens',
    ])
  })

  it('passes kit tokens, the window height and own properties', () => {
    expect(
      rules(
        sheet,
        '.po-a { --po-gap: 4px; color: var(--ink); height: var(--pk-win-h); gap: var(--po-gap); }',
      ),
    ).toEqual([])
  })
})

describe('T5 book face', () => {
  it('fails on the kit book face outside the allow list', () => {
    expect(BOOK_FACE_ALLOW).toEqual([])
    expect(rules(sheet, '.po-a { font-family: var(--font-book); }')).toEqual([
      'T4 tokens',
      'T5 book face',
    ])
    expect(rules(screen, '<p className="pk-book" />')).toEqual(['T5 book face'])
    expect(rules(screen, "const face = 'Newsreader'")).toEqual(['T5 book face'])
  })

  it('passes the chrome faces', () => {
    expect(rules(sheet, '.po-a { font-family: var(--font-ui); }')).toEqual([])
  })
})

describe('checkPolkaTree', () => {
  // walks the real tree twice and parses its `zoom` files: slow under load
  it('passes the real tree', { timeout: 30_000 }, () => {
    expect(checkPolkaTree(ROOT)).toEqual([])
    expect(main(ROOT)).toBe(0)
  })

  it('reads kit folders in folder order and declared tokens only', () => {
    const root = tmpRoot({})
    expect(readUiFolders(root)).toEqual(['Badge', 'Button'])
    expect(readStartFolders(root)).toEqual(['BookTile', 'StartBar'])
    expect(readStartFolders(path.join(root, 'no-kit'))).toEqual([])
    expect([...readKitTokens(root)]).toEqual(['--ink', '--paper'])
  })

  it('reports a missing door, skips Markdown and prints file:line: rule', () => {
    const root = tmpRoot({
      'src/polka/README.md': 'no --ui-scale, no Newsreader',
      'src/polka/a.tsx': '\n<div className="flex" />',
    })
    const findings = checkPolkaTree(root)
    expect(findings.map(formatFinding)).toEqual([
      'src/polka/kit.ts:1: T1 door (no line for uikit/src/ui/Badge)',
      'src/polka/kit.ts:1: T1 door (no line for uikit/src/ui/Button)',
      'src/polka/kitStart.ts:1: T1 door (no line for uikit/src/start/BookTile)',
      'src/polka/kitStart.ts:1: T1 door (no line for uikit/src/start/StartBar)',
      ...START_EXTRAS.map(
        (m) => `src/polka/kitStart.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...SAMPLE_MODULES.map(
        (m) => `src/polka/kitSample.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...FRAME_MODULES.map(
        (m) => `src/polka/kitFrame.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...BOOK_MODULES.map(
        (m) => `src/polka/kitBook.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...FINISH_MODULES.map(
        (m) => `src/polka/kitFinish.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...FINISH_PICKS.map(
        (l) => `src/polka/kitFinish.ts:1: T1 door (no line for ${l})`,
      ),
      ...COVER_MODULES.map(
        (m) => `src/polka/kitCover.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...SETTINGS_MODULES.map(
        (m) =>
          `src/polka/kitSettings.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...KIT_SHELF_MODULES.map(
        (m) => `src/polka/kitShelf.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...SHELF_MODULES.map(
        (m) => `src/shelf/kit.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...DESIGN_MODULES.map(
        (m) => `src/polka/kitDesign.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      ...MASTERS_MODULES.map(
        (m) =>
          `src/polka/kitMasters.ts:1: T1 door (no line for uikit/src/${m})`,
      ),
      'src/polka/a.tsx:2: T2 no Tailwind (class flex)',
    ])
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(main(root)).toBe(1)
    expect(error).toHaveBeenCalledTimes(
      14 +
        FRAME_MODULES.length +
        BOOK_MODULES.length +
        FINISH_MODULES.length +
        FINISH_PICKS.length +
        COVER_MODULES.length +
        SETTINGS_MODULES.length +
        SHELF_MODULES.length +
        DESIGN_MODULES.length +
        KIT_SHELF_MODULES.length +
        MASTERS_MODULES.length,
    )
  })

  it('passes a clean tree with its door', () => {
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      'src/polka/notes.txt': 'flex zoom',
    })
    expect(checkPolkaTree(root)).toEqual([])
  })

  it('opens the Finish parts P39a needs, the cards held back, and settles CheckList', () => {
    // the door file matches the list: the data-driven test over the door lists
    for (const m of ['finish/CheckList/CheckList', 'finish/check']) {
      expect(FINISH_MODULES, m).toContain(m)
    }
    expect(Object.keys(finish.heldBack)).toEqual([
      'finish/Cards/PdfCardView',
      'finish/Cards/PublishCardView',
      'finish/Cards/SiteCardView',
    ])
    expect(FINISH_PICKS).toEqual([
      "export { CheckList } from '../../uikit/src/finish/CheckList/CheckList'",
      "export type { CheckList as CheckState } from '../../uikit/src/finish/check'",
    ])
  })

  it('T1 holds the Finish door picks after its module lines, in order', () => {
    const lines = goodFinishDoor.trimEnd().split('\n')
    const [pickA, pickB] = lines.splice(-2)
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [KIT_FINISH_TS]: [...lines, pickB, pickA, ''].join('\n'),
    })
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitFinish.ts:${lines.length + 1}: T1 door (out of folder order: ${pickB})`,
    ])
  })

  it('T1 fails a Finish door line out of order or not its own', () => {
    const [first, second, ...rest] = goodFinishDoor.split('\n')
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [KIT_FINISH_TS]: [second, first, ...rest].join('\n'),
    })
    expect(
      checkPolkaTree(root).some(
        (f) => f.file === KIT_FINISH_TS && f.rule === 'T1 door',
      ),
    ).toBe(true)
  })

  it('T6 fails the Finish door whose line reaches finish/demo/', () => {
    const sheet = 'uikit/src/finish/FinishSheet/FinishSheet.tsx'
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [sheet]:
        "import type { Card } from '../demo/state'\nexport const s = 1\n",
      'uikit/src/finish/demo/state.ts': 'export type Card = 1\n',
    })
    const line = FINISH_MODULES.indexOf('finish/FinishSheet/FinishSheet') + 1
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitFinish.ts:${line}: T6 closed door (../../uikit/src/finish/FinishSheet/FinishSheet reaches uikit/src/finish/demo/state.ts)`,
    ])
  })

  it('T6 allows the Finish door ui, core, finish, FinishButton and CutText only', () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/finish/CopyLine/CopyLine.tsx': `export * from '../../../../${target.replace(/\.tsx?$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_FINISH_TS,
        "export * from '../../uikit/src/finish/CopyLine/CopyLine'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/ui/Badge/Badge.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/finish/RunBlock/RunBlock.tsx',
      'uikit/src/frame/FinishButton/FinishButton.tsx',
      'uikit/src/settings/CutText/CutText.tsx',
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    for (const bad of [
      'uikit/src/finish/demo/check.ts',
      'uikit/src/finish/scenarios/pdf-export/a.ts',
      'uikit/src/frame/Table/Table.tsx',
      'uikit/src/book/MissRow/MissRow.tsx',
      'uikit/src/start/Steps/Steps.tsx',
      'uikit/src/settings/a.ts',
      'uikit/src/cover/CoverFace.tsx',
      'uikit/src/sample/book.ts',
      'uikit/src/demo/walk.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })

  it('T1 fails a Cover door line out of order or not its own', () => {
    const [first, second, ...rest] = goodCoverDoor.split('\n')
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [KIT_COVER_TS]: [second, first, ...rest].join('\n'),
    })
    expect(
      checkPolkaTree(root).some(
        (f) => f.file === KIT_COVER_TS && f.rule === 'T1 door',
      ),
    ).toBe(true)
  })

  it('T6 fails the Cover door whose line reaches cover/demo/', () => {
    const layout = 'uikit/src/cover/CoverSet/layout.tsx'
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [layout]:
        "import type { Cover } from '../demo/cover'\nexport const l = 1\n",
      'uikit/src/cover/demo/cover.ts': 'export type Cover = 1\n',
    })
    const line = COVER_MODULES.indexOf('cover/CoverSet/layout') + 1
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitCover.ts:${line}: T6 closed door (../../uikit/src/cover/CoverSet/layout reaches uikit/src/cover/demo/cover.ts)`,
    ])
  })

  it('T6 allows the Cover door ui, core, cover and the named book and frame parts only', () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/cover/BarSwitch/BarSwitch.tsx': `export * from '../../../../${target.replace(/\.(?:tsx?|css)$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_COVER_TS,
        "export * from '../../uikit/src/cover/BarSwitch/BarSwitch'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/ui/Badge/Badge.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/cover/TableNote/TableNote.tsx',
      'uikit/src/book/types.ts',
      'uikit/src/book/PhotoInFrame/PhotoInFrame.tsx',
      'uikit/src/book/PhotoExtent/PhotoExtent.tsx',
      'uikit/src/book/SpreadPaper/Slot.tsx',
      'uikit/src/book/CaptionField/CaptionField.tsx',
      'uikit/src/frame/PhotoBar/PhotoBar.tsx',
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    for (const bad of [
      'uikit/src/cover/demo/tone.ts',
      'uikit/src/cover/scenarios/cover-editor/a.ts',
      'uikit/src/book/SpreadPaper/SpreadPaper.tsx',
      'uikit/src/book/typesExtra.ts',
      'uikit/src/book/MissRow/MissRow.tsx',
      'uikit/src/frame/Table/Table.tsx',
      'uikit/src/frame/demo/sampleBook.ts',
      'uikit/src/finish/CopyLine/CopyLine.tsx',
      'uikit/src/settings/a.ts',
      'uikit/src/sample/photos.ts',
      'uikit/src/demo/walk.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })

  it('T6 fails the Settings door whose line reaches settings/demo/', () => {
    const card = 'uikit/src/settings/SettingsCard/SettingsCard.tsx'
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [card]: "import { LIB } from '../demo/words'\nexport const c = LIB\n",
      'uikit/src/settings/demo/words.ts': 'export const LIB = 1\n',
    })
    const line =
      SETTINGS_MODULES.indexOf('settings/SettingsCard/SettingsCard') + 1
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitSettings.ts:${line}: T6 closed door (../../uikit/src/settings/SettingsCard/SettingsCard reaches uikit/src/settings/demo/words.ts)`,
    ])
  })

  it('T6 allows the Settings door ui, core, settings and the named frame and finish parts only', () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/settings/FormFoot/FormFoot.tsx': `export * from '../../../../${target.replace(/\.(?:tsx?|css)$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_SETTINGS_TS,
        "export * from '../../uikit/src/settings/FormFoot/FormFoot'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/ui/Icon/Icon.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/settings/CutText/CutText.tsx',
      'uikit/src/frame/BackButton/BackButton.tsx',
      'uikit/src/finish/CheckList/CheckList.tsx',
      'uikit/src/finish/FailBlock/FailBlock.tsx',
      'uikit/src/finish/check.ts',
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    for (const bad of [
      'uikit/src/settings/demo/hosting.ts',
      'uikit/src/settings/scenarios/site-settings/a.ts',
      'uikit/src/finish/demo/check.ts',
      'uikit/src/finish/checkExtra.ts',
      'uikit/src/finish/CopyLine/CopyLine.tsx',
      'uikit/src/frame/Table/Table.tsx',
      'uikit/src/start/ChangeFolderDialog/ChangeFolderDialog.tsx',
      'uikit/src/cover/TableNote/TableNote.tsx',
      'uikit/src/book/types.ts',
      'uikit/src/sample/photos.ts',
      'uikit/src/demo/walk.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })

  it('T6 allows nothing to a door that is not closed', () => {
    const root = tmpRoot({
      'uikit/src/ui/Badge/Badge.tsx': 'export const b = 1\n',
    })
    expect(
      checkClosedDoor(root, KIT_TS, `${doorLine('Badge')}\n`).map(
        (f) => f.detail,
      ),
    ).toEqual([
      '../../uikit/src/ui/Badge/Badge reaches uikit/src/ui/Badge/Badge.tsx',
    ])
  })

  it('T6 fails a closed door whose line reaches the demo through a type import', () => {
    const table = 'uikit/src/frame/Table/Table.tsx'
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [table]: [
        "import { useState } from 'react'",
        "import { Button } from '../../ui/Button/Button'",
        "export * from './useCamera'",
      ].join('\n'),
      'uikit/src/ui/Button/Button.tsx': 'export const Button = 1\n',
      'uikit/src/frame/Table/useCamera.ts':
        "import type { FrameState } from '../demo/state'\nexport const c = 1\n",
      'uikit/src/frame/demo/state.ts': 'export type FrameState = 1\n',
    })
    expect(importClosure(root, table)).toEqual([
      table,
      'uikit/src/ui/Button/Button.tsx',
      'uikit/src/frame/Table/useCamera.ts',
      'uikit/src/frame/demo/state.ts',
    ])
    const line = FRAME_MODULES.indexOf('frame/Table/Table') + 1
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitFrame.ts:${line}: T6 closed door (../../uikit/src/frame/Table/Table reaches uikit/src/frame/demo/state.ts)`,
    ])
  })

  it('T6 allows ui, core, frame, book and three Start parts only', () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/book/TileCross/TileCross.tsx': `export * from '../../../../${target.replace(/\.tsx?$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_BOOK_TS,
        "export * from '../../uikit/src/book/TileCross/TileCross'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/ui/Badge/Badge.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/frame/MoreMenu/MoreMenu.tsx',
      'uikit/src/book/MissRow/MissRow.tsx',
      'uikit/src/start/FirstRun/FirstRun.tsx',
      'uikit/src/start/SampleLine/SampleLine.tsx',
      'uikit/src/start/Steps/Steps.tsx',
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    for (const bad of [
      'uikit/src/demo/walk.ts',
      'uikit/src/book/scenarios/one.ts',
      'uikit/src/book/demo/book.ts',
      'uikit/src/sample/book.ts',
      'uikit/src/kit/win.ts',
      'uikit/src/pages/a.ts',
      'uikit/src/cover/CoverFace.tsx',
      'uikit/src/design/demo.ts',
      'uikit/src/masters/a.ts',
      'uikit/src/finish/a.ts',
      'uikit/src/settings/a.ts',
      'uikit/src/shelf/a.ts',
      'uikit/src/start/BookTile/BookTile.tsx',
      'src/core/pages.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
    // a line or an import that names no file fails too
    const root = tmpRoot({
      'uikit/src/book/TileCross/TileCross.tsx': "import './gone'\n",
    })
    expect(
      checkClosedDoor(
        root,
        KIT_BOOK_TS,
        "export * from '../../uikit/src/book/Nope/Nope'\nexport * from '../../uikit/src/book/TileCross/TileCross'\n",
      ).map((f) => `${f.line} ${f.detail}`),
    ).toEqual([
      '1 ../../uikit/src/book/Nope/Nope reaches ?../../uikit/src/book/Nope/Nope',
      '2 ../../uikit/src/book/TileCross/TileCross reaches ?./gone in uikit/src/book/TileCross/TileCross.tsx',
    ])
  })
})

describe('the shelf tree src/shelf/', () => {
  const site = 'src/shelf/mountSite.ts'

  it('T1 refuses a shelf file importing src/polka, src/ui or src/editor', () => {
    expect(rules(site, "import { x } from '../polka/kit'")).toEqual(['T1 door'])
    expect(rules(site, "import { x } from '../ui/Button'")).toEqual(['T1 door'])
    expect(
      rules('src/shelf/faces/PageFace.tsx', "import x from '../../editor'"),
    ).toEqual(['T1 door'])
    expect(
      checkPolkaFile(site, "\nimport { x } from '../editor/a/b'", ctx).map(
        formatFinding,
      ),
    ).toEqual([
      'src/shelf/mountSite.ts:2: T1 door (../editor/a/b leaves the shelf tree)',
    ])
    // its own files and the product parts R2 names stay open
    expect(
      rules(
        site,
        [
          "import { a } from './kit'",
          "import { b } from '../core/book'",
          "import { c } from '../site/siteModel'",
          "import { d } from '../polkadot/x'",
        ].join('\n'),
      ),
    ).toEqual([])
    // the polka tree may still read src/ui's neighbours by its own rules
    expect(rules(screen, "import { x } from '../ui/Button'")).toEqual([])
  })

  it('T1 opens uikit/ to the shelf door and its kit.css only', () => {
    expect(
      rules(site, "import { r } from '../../uikit/src/shelf/site/root'"),
    ).toEqual(['T1 door'])
    for (const spec of SHELF_KIT_CSS_IMPORTS) {
      expect(rules(SHELF_KIT_CSS, `@import '${spec}';`)).toEqual([])
    }
    expect(
      rules(SHELF_KIT_CSS, "@import '../../uikit/src/styles/type.css';"),
    ).toEqual(['T1 door'])
    expect(rules(SHELF_KIT_TS, goodShelfDoor)).toEqual([])
    expect(
      rules(
        SHELF_KIT_TS,
        `${goodShelfDoor}export * from '../../uikit/src/shelf/site/map'\n`,
      ),
    ).toEqual(['T1 door'])
  })

  it('T1 holds kitShelf.ts empty until its modules are listed', () => {
    expect(rules(KIT_SHELF_TS, goodKitShelfDoor)).toEqual([])
    expect(
      checkPolkaFile(
        KIT_SHELF_TS,
        "export * from '../../uikit/src/frame/Preview/PreviewHost'\n",
        ctx,
      ).map((f) => f.detail),
    ).toEqual([
      "not a door line: export * from '../../uikit/src/frame/Preview/PreviewHost'",
      ...KIT_SHELF_MODULES.map((m) => `no line for uikit/src/${m}`),
    ])
  })

  it('T2 takes ps-, pk-, is- classes there; T3–T5 are the polka tree’s', () => {
    expect(
      rules(
        'src/shelf/faces/PageFace.tsx',
        '<i className="ps-face pk-a is-on" />',
      ),
    ).toEqual([])
    expect(
      rules('src/shelf/faces/PageFace.tsx', '<i className="po-face" />'),
    ).toEqual(['T2 no Tailwind'])
    expect(rules('src/shelf/site.css', '.ps-root { color: red; }')).toEqual([])
    expect(rules('src/shelf/site.css', '.flex { color: red; }')).toEqual([
      'T2 no Tailwind',
    ])
    expect(rules('src/shelf/site.css', '@apply flex;')).toEqual([
      'T2 no Tailwind',
    ])
    expect(rules(screen, '<i className="ps-face" />')).toEqual([
      'T2 no Tailwind',
    ])
    expect(
      rules(
        'src/shelf/site.css',
        '.ps-a { font-family: var(--font-book); width: var(--ps-w); }',
      ),
    ).toEqual([])
  })

  it('T6 refuses a shelf door line reaching the kit demo or scenarios', () => {
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      'uikit/src/shelf/site/toast.tsx':
        "import { SHELF } from '../demo/books'\nexport const t = SHELF\n",
      'uikit/src/shelf/demo/books.ts': 'export const SHELF = 1\n',
      'uikit/src/shelf/site/root.tsx':
        "import type { S } from '../scenarios/site/a'\nexport const r = 1\n",
      'uikit/src/shelf/scenarios/site/a.ts': 'export type S = 1\n',
    })
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/shelf/kit.ts:${SHELF_MODULES.indexOf('shelf/site/root') + 1}: T6 closed door (../../uikit/src/shelf/site/root reaches uikit/src/shelf/scenarios/site/a.ts)`,
      `src/shelf/kit.ts:${SHELF_MODULES.indexOf('shelf/site/toast') + 1}: T6 closed door (../../uikit/src/shelf/site/toast reaches uikit/src/shelf/demo/books.ts)`,
    ])
  })

  it('T6 allows the shelf doors shelf/site, the preview module, arrival and paperTone only', () => {
    /** @param {string} door @param {string} target repo-relative file the part imports */
    const reach = (door, target) => {
      const root = tmpRoot({
        'uikit/src/shelf/site/brand.ts': `export * from '../../../../${target.replace(/\.(?:tsx?|css)$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        door,
        "export * from '../../uikit/src/shelf/site/brand'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    const ok = [
      'uikit/src/shelf/site/engine.ts',
      'uikit/src/shelf/PreviewBook/preview.ts',
      'uikit/src/core/arrival.ts',
      'uikit/src/book/SpreadPaper/paperTone.ts',
    ]
    const bad = [
      'uikit/src/shelf/demo/books.ts',
      'uikit/src/shelf/scenarios/a.ts',
      'uikit/src/shelf/Site/SiteMount.tsx',
      'uikit/src/shelf/PreviewBook/PreviewMount.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/book/SpreadPaper/SpreadPaper.tsx',
      'uikit/src/cover/demo/tone.ts',
      'uikit/src/sample/photos.ts',
      'uikit/src/settings/a.ts',
      'uikit/src/finish/a.ts',
      'uikit/src/start/a.ts',
      'uikit/src/demo/walk.ts',
    ]
    /** The Preview's own parts reach the kit's ui/ and cover/tone; the site door does not. */
    const previewOnly = [
      'uikit/src/frame/Preview/PreviewHost.tsx',
      'uikit/src/cover/tone.ts',
      'uikit/src/ui/Button/Button.tsx',
    ]
    for (const t of [...ok, ...previewOnly]) {
      expect(reach(KIT_SHELF_TS, t), t).toEqual([])
    }
    for (const t of ok) expect(reach(SHELF_KIT_TS, t), t).toEqual([])
    for (const t of [...bad, ...previewOnly]) {
      expect(reach(SHELF_KIT_TS, t), t).toEqual([t])
    }
    for (const t of [...bad, 'uikit/src/frame/Preview/demo/a.ts']) {
      expect(reach(KIT_SHELF_TS, t), t).toEqual([t])
    }
  })
})

describe('the Design door kitDesign.ts', () => {
  it('T1 fails a Design door line out of order or not its own', () => {
    const [first, second] = DESIGN_MODULES
    const swapped = doorOf([second, first, ...DESIGN_MODULES.slice(2)])
    expect(
      checkPolkaFile(KIT_DESIGN_TS, swapped, ctx).map((f) => f.detail),
    ).toEqual([
      `out of folder order: export * from '../../uikit/src/${second}'`,
    ])
    expect(
      checkPolkaFile(
        KIT_DESIGN_TS,
        `${goodDesignDoor}export * from '../../uikit/src/design/demo/state'\n`,
        ctx,
      ).map((f) => f.detail),
    ).toEqual([
      "not a door line: export * from '../../uikit/src/design/demo/state'",
    ])
  })

  it('T6 refuses a Design door line reaching design/demo/ or scenarios/', () => {
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      'uikit/src/design/SnapLine/SnapLine.tsx':
        "import { SNAP_PX } from '../demo/snap'\nexport const s = SNAP_PX\n",
      'uikit/src/design/demo/snap.ts': 'export const SNAP_PX = 8\n',
      'uikit/src/design/SnapLabel/SnapLabel.tsx':
        "import type { S } from '../scenarios/snap/a'\nexport const l = 1\n",
      'uikit/src/design/scenarios/snap/a.ts': 'export type S = 1\n',
    })
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitDesign.ts:${DESIGN_MODULES.indexOf('design/SnapLabel/SnapLabel') + 1}: T6 closed door (../../uikit/src/design/SnapLabel/SnapLabel reaches uikit/src/design/scenarios/snap/a.ts)`,
      `src/polka/kitDesign.ts:${DESIGN_MODULES.indexOf('design/SnapLine/SnapLine') + 1}: T6 closed door (../../uikit/src/design/SnapLine/SnapLine reaches uikit/src/design/demo/snap.ts)`,
    ])
  })

  it('T6 allows the Design door ui, core, design and the named book and frame parts only', () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/design/SnapLine/SnapLine.tsx': `export * from '../../../../${target.replace(/\.(?:tsx?|css)$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_DESIGN_TS,
        "export * from '../../uikit/src/design/SnapLine/SnapLine'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/ui/Button/Button.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/design/SnapLabel/SnapLabel.tsx',
      'uikit/src/book/types.ts',
      'uikit/src/book/place.ts',
      'uikit/src/book/PhotoInFrame/PhotoInFrame.tsx',
      'uikit/src/book/PhotoExtent/PhotoExtent.tsx',
      'uikit/src/book/SpreadPaper/Slot.tsx',
      'uikit/src/book/SpreadPaper/PaperBox.tsx',
      'uikit/src/frame/Table/Table.tsx',
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    /** @param {string} sheet repo-relative stylesheet the part imports */
    const reachSheet = (sheet) => {
      const root = tmpRoot({
        'uikit/src/design/MasterItem/MasterItem.tsx': `import '../../../../${sheet}'\nexport const m = 1\n`,
        [sheet]: '.a { color: red; }\n',
      })
      return checkClosedDoor(
        root,
        KIT_DESIGN_TS,
        "export * from '../../uikit/src/design/MasterItem/MasterItem'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    // the paper's sheet alone (the master item's type and place, KM4), not another of SpreadPaper's
    expect(reachSheet('uikit/src/book/SpreadPaper/SpreadPaper.css')).toEqual([])
    expect(reachSheet('uikit/src/book/SpreadPaper/Other.css')).toEqual([
      'uikit/src/book/SpreadPaper/Other.css',
    ])
    for (const bad of [
      'uikit/src/design/demo/state.ts',
      'uikit/src/design/scenarios/snap/a.ts',
      'uikit/src/book/demo/book.ts',
      'uikit/src/book/typesExtra.ts',
      'uikit/src/book/placement.ts',
      'uikit/src/book/SpreadPaper/SpreadPaper.tsx',
      'uikit/src/book/SpreadPaper/paperTone.ts',
      'uikit/src/book/Flatplan/Flatplan.tsx',
      'uikit/src/frame/TopBar/TopBar.tsx',
      'uikit/src/frame/demo/sampleBook.ts',
      'uikit/src/cover/CoverSet/CoverSet.tsx',
      'uikit/src/sample/photos.ts',
      'uikit/src/demo/walk.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })

  it("opens Design's types, turn, typing, GridUnder and TextFrame (with its closure), and today's tree passes T6", () => {
    for (const m of [
      'design/types',
      'design/turn',
      'design/typing',
      'design/GridUnder/GridUnder',
      'design/TextFrame/hidden',
      'design/TextFrame/TextMarks',
      'design/TextFrame/TextFrame',
      'design/FrameMenu/FrameMenu',
      'design/FrameMenu/rows',
    ]) {
      expect(DESIGN_MODULES, m).toContain(m)
    }
    const real = fs.readFileSync(path.join(ROOT, KIT_DESIGN_TS), 'utf8')
    expect(checkClosedDoor(ROOT, KIT_DESIGN_TS, real)).toEqual([])
  })

  it("T6 allows the Design door the paper's type (PaperText), not the rest of SpreadPaper", () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/design/TextFrame/TextFrame.tsx': `export * from '../../../../${target.replace(/\.tsx?$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_DESIGN_TS,
        "export * from '../../uikit/src/design/TextFrame/TextFrame'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    expect(reach('uikit/src/book/SpreadPaper/PaperText.tsx')).toEqual([])
    for (const bad of [
      'uikit/src/book/SpreadPaper/PaperTextExtra.tsx',
      'uikit/src/book/SpreadPaper/SpreadPaper.tsx',
      'uikit/src/book/demo/layouts.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })
})

describe('the Masters door kitMasters.ts', () => {
  it('holds back the named parts: none is a door line, each says why', () => {
    const real = fs.readFileSync(path.join(ROOT, KIT_MASTERS_TS), 'utf8')
    for (const [m, why] of Object.entries(MASTERS_HELD_BACK)) {
      expect(MASTERS_MODULES, m).not.toContain(m)
      expect(real, m).not.toContain(`uikit/src/${m}'`)
      expect(why, m).toMatch(/^(?:T6|app strict tsc): /)
    }
  })

  it('T1 fails a Masters door line out of order or not its own', () => {
    const [first, second] = MASTERS_MODULES
    const swapped = doorOf([second, first, ...MASTERS_MODULES.slice(2)])
    expect(
      checkPolkaFile(KIT_MASTERS_TS, swapped, ctx).map((f) => f.detail),
    ).toEqual([
      `out of folder order: export * from '../../uikit/src/${second}'`,
    ])
    expect(
      checkPolkaFile(
        KIT_MASTERS_TS,
        `${goodMastersDoor}export * from '../../uikit/src/masters/demo/state'\n`,
        ctx,
      ).map((f) => f.detail),
    ).toEqual([
      "not a door line: export * from '../../uikit/src/masters/demo/state'",
    ])
  })

  it('T6 refuses a Masters door line reaching masters/demo/ or scenarios/', () => {
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      'uikit/src/masters/EditBand/EditBand.tsx':
        "import { M } from '../demo/masters'\nexport const e = M\n",
      'uikit/src/masters/demo/masters.ts': 'export const M = 1\n',
      'uikit/src/masters/MasterMenu/MasterMenu.tsx':
        "import type { S } from '../scenarios/master-tag/a'\nexport const m = 1\n",
      'uikit/src/masters/scenarios/master-tag/a.ts': 'export type S = 1\n',
    })
    expect(checkPolkaTree(root).map(formatFinding)).toEqual([
      `src/polka/kitMasters.ts:${MASTERS_MODULES.indexOf('masters/EditBand/EditBand') + 1}: T6 closed door (../../uikit/src/masters/EditBand/EditBand reaches uikit/src/masters/demo/masters.ts)`,
      `src/polka/kitMasters.ts:${MASTERS_MODULES.indexOf('masters/MasterMenu/MasterMenu') + 1}: T6 closed door (../../uikit/src/masters/MasterMenu/MasterMenu reaches uikit/src/masters/scenarios/master-tag/a.ts)`,
    ])
  })

  it('T6 allows the Masters door ui, core, masters, the named book and frame parts and the Design door modules only', () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/masters/EditBand/EditBand.tsx': `export * from '../../../../${target.replace(/\.(?:tsx?|css)$/, '')}'\n`,
        [target]: 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_MASTERS_TS,
        "export * from '../../uikit/src/masters/EditBand/EditBand'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/ui/Button/Button.tsx',
      'uikit/src/core/win.ts',
      'uikit/src/masters/words.ts',
      'uikit/src/masters/MasterMenu/MasterMenu.tsx',
      'uikit/src/book/types.ts',
      'uikit/src/book/Carried/Carried.tsx',
      'uikit/src/frame/ZoomItem/ZoomItem.tsx',
      'uikit/src/frame/SizeButton/sizePopover.ts',
      // P32a's MasterBar: ZoomItem's camera
      'uikit/src/frame/Table/Table.tsx',
      ...DESIGN_MODULES.map((m) => `uikit/src/${m}.tsx`),
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    for (const bad of [
      'uikit/src/masters/demo/state.ts',
      'uikit/src/masters/scenarios/master-tag/a.ts',
      'uikit/src/design/Inspector/PhotoSection.tsx',
      'uikit/src/design/Inspector/order.ts',
      'uikit/src/design/DesignSurface/CropBox.tsx',
      'uikit/src/design/demo/spreadPanel.ts',
      'uikit/src/book/typesExtra.ts',
      'uikit/src/book/SpreadPaper/SpreadPaper.tsx',
      // its sheet only (MasterBar's look), never its module
      'uikit/src/frame/SpreadBar/SpreadBar.tsx',
      'uikit/src/frame/SizeButton/SizeButton.tsx',
      'uikit/src/frame/demo/sampleBook.ts',
      'uikit/src/sample/photos.ts',
      'uikit/src/demo/walk.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })

  it("holds KM3's parts back, and each T6 reason names the module today's tree reaches first", () => {
    // MasterBar is a door line since P32a; MasterInspector passes T6 but not the app's strict tsc
    expect(Object.keys(MASTERS_HELD_BACK)).toContain(
      'masters/MasterInspector/MasterTextPanel',
    )
    expect(MASTERS_MODULES).toContain('masters/MasterSurface/MasterBar')
    expect(
      checkClosedDoor(
        ROOT,
        KIT_MASTERS_TS,
        "export * from '../../uikit/src/masters/MasterSurface/MasterBar'\n",
      ),
    ).toEqual([])
    for (const [m, why] of Object.entries(MASTERS_HELD_BACK)) {
      const found = checkClosedDoor(
        ROOT,
        KIT_MASTERS_TS,
        `export * from '../../uikit/src/${m}'\n`,
      )
      if (!why.startsWith('T6: ')) {
        expect(found, m).toEqual([])
        continue
      }
      expect(found, m).toHaveLength(1)
      const reached = found[0].detail.replace(/^.* reaches uikit\/src\//, '')
      const named =
        why.includes(reached.replace(/\.[a-z]+$/, '')) ||
        why.includes(`${path.posix.dirname(reached)}/`)
      expect(named, `${m} reaches ${reached}`).toBe(true)
    }
  })

  it("opens P31a's and P31b's parts (the row, the paper, the tags, the carried master), and today's tree passes T6", () => {
    for (const m of [
      'masters/types',
      'masters/MasterPaper/MasterPaper',
      'masters/MastersRow/MastersRow',
      'masters/MasterTagButton/MasterTagButton',
      'masters/TagMenu/TagMenu',
      'masters/CarriedMaster/CarriedMaster',
      'masters/MasterSurface/insets',
    ]) {
      expect(MASTERS_MODULES, m).toContain(m)
      expect(Object.keys(MASTERS_HELD_BACK), m).not.toContain(m)
    }
    const real = fs.readFileSync(path.join(ROOT, KIT_MASTERS_TS), 'utf8')
    expect(checkClosedDoor(ROOT, KIT_MASTERS_TS, real)).toEqual([])
  })

  it("T6 allows the Masters door the paper's type under TextFrame: book/place, PaperText and the paper's sheet only", () => {
    /** @param {string} target repo-relative file the part imports */
    const reach = (target) => {
      const root = tmpRoot({
        'uikit/src/masters/EditBand/EditBand.tsx': target.endsWith('.css')
          ? `import '../../../../${target}'\nexport const e = 1\n`
          : `export * from '../../../../${target.replace(/\.tsx?$/, '')}'\n`,
        [target]: target.endsWith('.css')
          ? '.a { color: red; }\n'
          : 'export const x = 1\n',
      })
      return checkClosedDoor(
        root,
        KIT_MASTERS_TS,
        "export * from '../../uikit/src/masters/EditBand/EditBand'\n",
      ).map((f) => f.detail.replace(/^.* reaches /, ''))
    }
    for (const ok of [
      'uikit/src/book/place.ts',
      'uikit/src/book/SpreadPaper/PaperText.tsx',
      'uikit/src/book/SpreadPaper/SpreadPaper.css',
    ]) {
      expect(reach(ok), ok).toEqual([])
    }
    for (const bad of [
      'uikit/src/book/placement.ts',
      'uikit/src/book/SpreadPaper/Slot.tsx',
      'uikit/src/book/SpreadPaper/Other.css',
      'uikit/src/design/demo/place.ts',
      'uikit/src/design/demo/spreads.ts',
    ]) {
      expect(reach(bad), bad).toEqual([bad])
    }
  })
})

describe('the door lists in scripts/polka-tree.doors.mjs', () => {
  it.each(Object.entries(DOOR_DATA))(
    'doors.%s: the door file holds its modules then its picks; each held-back part is no line and says why',
    (key, door) => {
      const real = fs.readFileSync(path.join(ROOT, door.door), 'utf8')
      const lines = real
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l !== '')
      expect(lines, key).toEqual([
        ...doorOf(door.modules).trim().split('\n'),
        ...(door.picks ?? []),
      ])
      for (const [m, why] of Object.entries(door.heldBack)) {
        expect(door.modules, m).not.toContain(m)
        expect(real, m).not.toContain(`uikit/src/${m}'`)
        expect(why, m).toMatch(/^(?:T6|app strict tsc): /)
        const file = ['.ts', '.tsx'].find((x) =>
          fs.existsSync(path.join(ROOT, 'uikit/src', m + x)),
        )
        expect(file, `${m} is a module of uikit/src/`).toBeDefined()
        if (!why.startsWith('T6: ') || !door.allow) continue
        // a T6 reason names the module today's tree reaches first
        const found = checkClosedDoor(
          ROOT,
          door.door,
          `export * from '../../uikit/src/${m}'\n`,
        )
        expect(found, m).toHaveLength(1)
        const reached = found[0].detail.replace(/^.* reaches uikit\/src\//, '')
        const named =
          why.includes(reached.replace(/\.[a-z]+$/, '')) ||
          why.includes(`${path.posix.dirname(reached)}/`)
        expect(named, `${m} reaches ${reached}`).toBe(true)
      }
    },
  )

  it('lists the doors in the gate order, and every door with an allow is closed', () => {
    expect(Object.keys(DOOR_DATA)).toEqual([
      'sample',
      'frame',
      'book',
      'finish',
      'cover',
      'settings',
      'kitShelf',
      'shelf',
      'design',
      'masters',
    ])
    expect(DOORS_FILE).toBe('scripts/polka-tree.doors.mjs')
    expect(sample.allow).toBeNull()
    for (const [key, door] of Object.entries(DOOR_DATA)) {
      if (!door.allow) continue
      const found = checkClosedDoor(
        ROOT,
        door.door,
        "export * from '../../uikit/src/demo/walk'\n",
      )
      expect(found, key).toHaveLength(1)
    }
  })
})

describe('findingHint: what to edit', () => {
  /** @param {string} file @param {string} rule @param {string} detail */
  const hint = (file, rule, detail) =>
    findingHint({ file, line: 1, rule, detail })

  it('T1 names the data file key and the entry to add', () => {
    expect(
      hint(
        KIT_DESIGN_TS,
        'T1 door',
        "not a door line: export * from '../../uikit/src/design/Inspector/PhotoSection'",
      ),
    ).toBe(
      'add "design/Inspector/PhotoSection" to doors.design.modules in scripts/polka-tree.doors.mjs',
    )
    expect(
      hint(
        KIT_START_TS,
        'T1 door',
        "not a door line: export * from '../../uikit/src/start/x'",
      ),
    ).toBe('add "start/x" to start.extras in scripts/polka-tree.doors.mjs')
    expect(
      hint(KIT_MASTERS_TS, 'T1 door', 'no line for uikit/src/masters/words'),
    ).toBe(
      'add the line export * from \'../../uikit/src/masters/words\', or drop "masters/words" from doors.masters.modules in scripts/polka-tree.doors.mjs',
    )
    expect(
      hint(KIT_FINISH_TS, 'T1 door', `no line for ${FINISH_PICKS[0]}`),
    ).toBe(
      'add the line, or drop it from doors.finish.picks in scripts/polka-tree.doors.mjs',
    )
    expect(hint(KIT_FINISH_TS, 'T1 door', 'not a door line: // x')).toBe(
      'a door holds only the lines of doors.finish.modules and doors.finish.picks in scripts/polka-tree.doors.mjs',
    )
    expect(
      hint(KIT_BOOK_TS, 'T1 door', `out of folder order: ${BOOK_MODULES[0]}`),
    ).toBe(
      'order the lines as doors.book.modules in scripts/polka-tree.doors.mjs',
    )
    expect(hint(KIT_BOOK_TS, 'T1 door', 'twice: x')).toBe(
      'drop the second line',
    )
  })

  it('T1 on a held-back part names its heldBack entry and reason', () => {
    const [m, why] = Object.entries(MASTERS_HELD_BACK)[0]
    expect(
      hint(
        KIT_MASTERS_TS,
        'T1 door',
        `not a door line: export * from '../../uikit/src/${m}'`,
      ),
    ).toBe(
      `"${m}" is held back (doors.masters.heldBack in scripts/polka-tree.doors.mjs): ${why}`,
    )
  })

  it('T1 outside the doors points at a door; kit.ts and the rest get none', () => {
    expect(hint(screen, 'T1 door', '../../uikit/src/ui/Button/Button')).toBe(
      'import it from a door (src/polka/kit*.ts); to open a module, add it to doors.<key>.modules in scripts/polka-tree.doors.mjs',
    )
    expect(hint(sheet, 'T1 door', '../../uikit/src/styles/x.css')).toBe('')
    expect(
      hint('src/shelf/a.ts', 'T1 door', '../polka/x leaves the shelf tree'),
    ).toBe('')
    expect(hint(KIT_TS, 'T1 door', 'no line for uikit/src/ui/Badge')).toBe('')
    expect(hint(screen, 'T2 no Tailwind', 'class flex')).toBe('')
  })

  it('T6 names the first blocked module and both ways out', () => {
    expect(
      hint(
        KIT_DESIGN_TS,
        'T6 closed door',
        '../../uikit/src/design/Inspector/PhotoSection reaches uikit/src/book/SpreadPaper/SpreadPaper.tsx',
      ),
    ).toBe(
      'the first blocked module is uikit/src/book/SpreadPaper/SpreadPaper.tsx: open it in the kit (move it under an allowed folder, doors.design.allow in scripts/polka-tree.doors.mjs), or add "design/Inspector/PhotoSection" to doors.design.heldBack with a reason and drop its door line',
    )
  })

  it('main prints each finding with its fix on the same line', () => {
    const root = tmpRoot({
      ...closedStandIns,
      ...goodDoors,
      [KIT_SAMPLE_TS]: `${doorOf(SAMPLE_MODULES)}export * from '../../uikit/src/sample/more'\n`,
    })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(main(root)).toBe(1)
    expect(error.mock.calls.map((c) => c[0])).toEqual([
      `${KIT_SAMPLE_TS}:${SAMPLE_MODULES.length + 1}: T1 door (not a door line: export * from '../../uikit/src/sample/more'); fix: add "sample/more" to doors.sample.modules in scripts/polka-tree.doors.mjs`,
    ])
  })
})
