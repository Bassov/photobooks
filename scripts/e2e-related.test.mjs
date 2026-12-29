import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  diffSignals,
  extractE2eClasses,
  extractE2eNames,
  extractE2eRefs,
  extractSrcClasses,
  extractSrcIds,
  extractSrcNames,
  formatSelection,
  fullReasons,
  hunkLinesByFile,
  importersOf,
  indexSpecs,
  isProduct,
  kinOf,
  localSelection,
  main,
  MAX_REACH,
  MAX_SHARDS,
  matchedIds,
  parseMax,
  reachOf,
  resolveImports,
  scopeSpecs,
  selectRelated,
  shardCount,
  sharedGround,
  specInArea,
} from './e2e-related.mjs'
import { unitFilter } from './e2e-shard.mjs'

/** @param {string} path @param {string[]} body */
function fileDiff(path, body) {
  return [
    `diff --git a/${path} b/${path}`,
    'index 1111111..2222222 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    ...body,
  ].join('\n')
}

const PANEL_DIFF = fileDiff('src/editor/Panel.tsx', [
  '@@ -10,5 +10,5 @@ export function Panel() {',
  '   return (',
  '-    <div data-testid="panel-old">',
  '+    <div data-testid="panel-new">',
  '       <Row testId="panel-row" />',
  '\\ No newline at end of file',
])

describe('hunkLinesByFile', () => {
  it('keeps added, removed and context hunk lines of src ts/tsx/css files only', () => {
    const diff = [
      PANEL_DIFF,
      fileDiff('src/editor/panel.css', [
        '@@ -1 +1 @@',
        '+[data-testid="css-id"] {}',
      ]),
      fileDiff('e2e/panel.spec.ts', [
        '@@ -1 +1 @@',
        "+getByTestId('e2e-only')",
      ]),
      fileDiff('src/editor/data.json', [
        '@@ -1 +1 @@',
        '+"data-testid": "json-id"',
      ]),
    ].join('\n')

    const files = hunkLinesByFile(diff)

    expect([...files.keys()]).toEqual([
      'src/editor/Panel.tsx',
      'src/editor/panel.css',
    ])
    expect(files.get('src/editor/Panel.tsx')).toEqual([
      '  return (',
      '    <div data-testid="panel-old">',
      '    <div data-testid="panel-new">',
      '      <Row testId="panel-row" />',
    ])
  })

  it('reads kit ids from uikit/src hunks and selects the e2e spec that looks them up', () => {
    const diff = [
      fileDiff('uikit/src/demo-parts/dialogs.tsx', [
        '@@ -230,2 +230,3 @@ function PrintDone() {',
        '         <p className="text-sm">{bookFile}</p>',
        '+        {single && <p data-testid="print-done-cover">{coverFile}</p>}',
      ]),
      fileDiff('uikit/scripts/qa.mjs', [
        '@@ -1 +1 @@',
        '+const id = "data-testid=\\"qa-only\\""',
      ]),
    ].join('\n')
    const spec = 'e2e/kit-pdf-export.spec.ts'
    const e2eFiles = new Map([
      [
        spec,
        "await expect(page.getByTestId('print-done-cover')).toHaveText('cover.pdf')",
      ],
    ])

    const files = hunkLinesByFile(diff)
    const srcIds = extractSrcIds([...files.values()].flat())
    const { selected } = selectRelated({ srcIds, e2eFiles })

    expect([...files.keys()]).toEqual(['uikit/src/demo-parts/dialogs.tsx'])
    expect(selected).toEqual([{ path: spec, ids: ['print-done-cover'] }])
  })

  it('reads no ids from file headers or lines outside the hunks', () => {
    const diff = [
      'diff --git a/src/a.tsx b/src/a.tsx',
      '--- a/src/a.tsx',
      '+++ b/src/a.tsx',
      '@@ -1 +1 @@',
      '+<p data-testid="in-hunk" />',
    ].join('\n')

    const ids = extractSrcIds([...hunkLinesByFile(diff).values()].flat())

    expect([...ids]).toEqual(['in-hunk'])
  })
})

describe('extractSrcIds', () => {
  it('reads literal, prop, object and css ids', () => {
    const ids = extractSrcIds([
      '<div data-testid="a-literal">',
      "<Sec testId='a-prop' />",
      "{ testId: 'a-object' }",
      '<Credit testid="a-lower" />',
      "'data-testid': dataTestId = 'a-default',",
      "<b data-testid={'a-braced'} />",
      '[data-testid="a-css"] { color: red }',
    ])

    expect([...ids].sort()).toEqual([
      'a-braced',
      'a-css',
      'a-default',
      'a-literal',
      'a-lower',
      'a-object',
      'a-prop',
    ])
  })

  it('turns a template literal into its prefix before ${', () => {
    const ids = extractSrcIds([
      'data-testid={`library-book-${book.id}`}',
      'testId={`plain-template`}',
      'data-testid={`${kind}-row`}',
    ])

    expect([...ids].sort()).toEqual(['library-book-*', 'plain-template'])
  })
})

describe('extractE2eRefs', () => {
  it('reads getByTestId and data-testid selectors, prefixes for templates and ^=', () => {
    const refs = extractE2eRefs(
      [
        "page.getByTestId('zoom-menu')",
        'page.getByTestId("site-name")',
        'page.getByTestId(`adjust-${key}`)',
        'page.locator(\'[data-testid="spread-view"]\')',
        'page.locator(\'[data-testid^="spread-list-item-"]\')',
        'page.locator(`[data-testid="${id}"]`)',
      ].join('\n'),
    )

    expect([...refs].sort()).toEqual([
      'adjust-*',
      'site-name',
      'spread-list-item-*',
      'spread-view',
      'zoom-menu',
    ])
  })
})

describe('matchedIds', () => {
  it('matches exact ids exactly and prefixes on either side by startsWith', () => {
    const src = new Set([
      'zoom-menu',
      'library-book-*',
      'adjust-gain',
      'cover-*',
      'other',
    ])
    const refs = new Set([
      'zoom-menu',
      'library-book-42',
      'adjust-*',
      'cover-text-*',
    ])

    expect(matchedIds(src, refs)).toEqual([
      'zoom-menu',
      'library-book-*',
      'adjust-gain',
      'cover-*',
    ])
    expect(matchedIds(new Set(['zoom']), new Set(['zoom-menu']))).toEqual([])
  })
})

describe('resolveImports', () => {
  it('resolves relative imports to known e2e files', () => {
    const files = new Set([
      'e2e/fixtures/panel.ts',
      'e2e/fixtures/png.mjs',
      'e2e/fixtures/index.ts',
    ])
    const text = [
      "import { open } from './fixtures/panel'",
      "import { png } from './fixtures/png.mjs'",
      "import { x } from './fixtures'",
      "import { y } from './fixtures/panel.js'",
      "import { expect } from '@playwright/test'",
      "const lazy = await import('./missing')",
    ].join('\n')

    expect(resolveImports('e2e/a.spec.ts', text, files)).toEqual([
      'e2e/fixtures/panel.ts',
      'e2e/fixtures/png.mjs',
      'e2e/fixtures/index.ts',
      'e2e/fixtures/panel.ts',
    ])
  })
})

describe('selectRelated', () => {
  const srcIds = new Set(['a', 'b', 'c', 'row-*'])

  it('ranks by matched ids, then path, and drops specs over the cap', () => {
    const e2eFiles = new Map([
      ['e2e/one.spec.ts', "getByTestId('a')"],
      [
        'e2e/three.spec.ts',
        "getByTestId('a'); getByTestId('b'); getByTestId('row-1')",
      ],
      ['e2e/two-b.spec.ts', "getByTestId('b'); getByTestId('c')"],
      ['e2e/two-a.spec.ts', "getByTestId('a'); getByTestId('c')"],
      ['e2e/none.spec.ts', "getByTestId('unrelated')"],
    ])

    const result = selectRelated({ srcIds, e2eFiles, max: 3 })

    expect(result.selected.map((s) => s.path)).toEqual([
      'e2e/three.spec.ts',
      'e2e/two-a.spec.ts',
      'e2e/two-b.spec.ts',
    ])
    expect(result.selected[0].ids).toEqual(['a', 'b', 'row-*'])
    expect(result.dropped).toEqual([{ path: 'e2e/one.spec.ts', ids: ['a'] }])
    expect(result.skipped).toEqual([])
  })

  it('skips flaky or changed specs and never selects support files', () => {
    const e2eFiles = new Map([
      ['e2e/flaky.spec.ts', "getByTestId('a')"],
      ['e2e/ok.spec.ts', "getByTestId('a')"],
      ['e2e/fixtures/helper.ts', "getByTestId('a')"],
    ])

    const result = selectRelated({
      srcIds,
      e2eFiles,
      skip: new Set(['e2e/flaky.spec.ts']),
    })

    expect(result.selected.map((s) => s.path)).toEqual(['e2e/ok.spec.ts'])
    expect(result.skipped).toEqual(['e2e/flaky.spec.ts'])
  })

  it('credits a spec with the ids of the support files it reaches', () => {
    const e2eFiles = new Map([
      [
        'e2e/user.spec.ts',
        "import { open } from './fixtures/open'\ngetByTestId('a')",
      ],
      [
        'e2e/fixtures/open.ts',
        "import { deep } from './deep'\nexport const open = 1",
      ],
      [
        'e2e/fixtures/deep.ts',
        "import { open } from './open'\ngetByTestId('b')",
      ],
    ])

    const result = selectRelated({ srcIds, e2eFiles })

    expect(result.selected).toEqual([
      { path: 'e2e/user.spec.ts', ids: ['a', 'b'] },
    ])
  })
})

describe('parseMax', () => {
  it('reads a positive integer and falls back to 12', () => {
    expect(parseMax('3')).toBe(3)
    expect(parseMax(undefined)).toBe(12)
    expect(parseMax('0')).toBe(12)
    expect(parseMax('2.5')).toBe(12)
  })
})

describe('formatSelection', () => {
  it('prints selected, dropped and skipped lists', () => {
    const text = formatSelection({
      selected: [{ path: 'e2e/a.spec.ts', ids: ['x', 'y'] }],
      dropped: [{ path: 'e2e/b.spec.ts', ids: ['x'] }],
      skipped: ['e2e/c.spec.ts'],
    })

    expect(text).toBe(
      [
        'related-e2e: selected 1',
        '  e2e/a.spec.ts (2: x, y)',
        'related-e2e: dropped 1 over the cap',
        '  e2e/b.spec.ts (1: x)',
        'related-e2e: skipped 1 (flaky or changed)',
        '  e2e/c.spec.ts',
        '',
      ].join('\n'),
    )
  })

  it('omits empty dropped and skipped lists', () => {
    expect(formatSelection({ selected: [], dropped: [], skipped: [] })).toBe(
      'related-e2e: selected 0\n',
    )
  })

  it('names the reach after the words, lists CI-only specs, and counts the dropped past 20', () => {
    const dropped = Array.from({ length: 22 }, (_, i) => ({
      path: `e2e/d${String(i).padStart(2, '0')}.spec.ts`,
      ids: ['reach:src/a/key.ts'],
    }))
    const text = formatSelection({
      selected: [
        { path: 'e2e/a.spec.ts', ids: ['x', 'reach:src/a/key.ts'] },
        {
          path: 'e2e/b.spec.ts',
          ids: ['reach:src/a/key.ts', 'reach:src/b.ts'],
        },
      ],
      dropped,
      skipped: [],
      ciOnly: ['e2e/polka-thumbs-fling.spec.ts'],
    })

    expect(text).toContain(
      [
        'related-e2e: selected 2',
        '  e2e/a.spec.ts (1: x) via reach:src/a/key.ts',
        '  e2e/b.spec.ts (via reach:src/a/key.ts, reach:src/b.ts)',
        'related-e2e: dropped 22 over the cap',
        '  e2e/d00.spec.ts (via reach:src/a/key.ts)',
      ].join('\n'),
    )
    expect(text).toContain('  e2e/d19.spec.ts (via reach:src/a/key.ts)\n')
    expect(text).not.toContain('e2e/d20.spec.ts')
    expect(text).toContain(
      '  … 2 more (CI runs them; E2E_RELATED_MAX raises the cap)\n',
    )
    expect(text).toMatch(
      /related-e2e: CI only 1 \(the Owner keeps them out of local runs\)\n {2}e2e\/polka-thumbs-fling\.spec\.ts\n$/,
    )
  })
})

describe('main', () => {
  const files = {
    'e2e/panel.spec.ts': "getByTestId('panel-new')",
    'e2e/changed.spec.ts': "getByTestId('panel-row')",
    'e2e/flaky.spec.ts': "getByTestId('panel-row')",
    'e2e/fresh.spec.ts': "getByTestId('panel-row')",
    'e2e/burn-in-fixtures/x.spec.ts': "getByTestId('panel-new')",
    'e2e/notes.md': "getByTestId('panel-new')",
    'src/editor/New.tsx': '<p data-testid="fresh-id" />',
  }

  /** @param {Record<string, string>} [extra] */
  function harness(extra = {}) {
    /** @type {string[][]} */
    const gitCalls = []
    /** @type {{ args: string[], env: NodeJS.ProcessEnv }[]} */
    const spawns = []
    const out = []
    const logs = []
    let clock = 1000
    const io = {
      /** @param {string[]} args */
      git: (args) => {
        gitCalls.push(args)
        const key = args.join(' ')
        if (
          key === 'merge-base origin/main HEAD' ||
          key === 'merge-base phase HEAD'
        ) {
          return ['base-sha\n']
        }
        if (args[0] === 'diff' && args[1] === '-U3') return [PANEL_DIFF]
        if (key === 'ls-files --others --exclude-standard -- src uikit/src') {
          return ['src/editor/New.tsx\n']
        }
        if (key === 'diff --name-only base-sha -- e2e')
          return ['e2e/changed.spec.ts\n']
        if (key === 'ls-files --others --exclude-standard -- e2e')
          return ['e2e/fresh.spec.ts\n']
        if (key === 'ls-files -- e2e') {
          return [
            Object.keys(files)
              .filter((p) => p.startsWith('e2e/'))
              .join('\n'),
          ]
        }
        return ['']
      },
      /** @param {string} path */
      readFile: (path) => ({ ...files, ...extra })[path] ?? '',
      loadFlaky: () => ['e2e/flaky.spec.ts'],
      /** @param {string} _file @param {string[]} args @param {{ env: NodeJS.ProcessEnv }} opts */
      spawn: (_file, args, opts) => {
        spawns.push({ args, env: opts.env })
        clock += 2500
        return /** @type {any} */ (harness.result)
      },
      /** @param {string} text */
      writeLog: (text) => logs.push(text),
      /** @param {string} text */
      write: (text) => out.push(text),
      now: () => clock,
    }
    return { io, gitCalls, spawns, out, logs }
  }
  /** @type {{ status: number | null, stdout: string, stderr: string }} */
  harness.result = { status: 0, stdout: '··\n', stderr: '' }

  it('diffs the working tree vs the merge-base, skips changed and flaky specs, runs the rest', () => {
    harness.result = { status: 0, stdout: '··\n', stderr: '' }
    const { io, gitCalls, spawns, out, logs } = harness()

    const code = main([], { PATH: '/bin' }, io)

    expect(code).toBe(0)
    expect(gitCalls).toContainEqual([
      'diff',
      '-U3',
      'base-sha',
      '--',
      'src',
      'uikit/src',
    ])
    expect(spawns).toHaveLength(1)
    const args = spawns[0].args
    expect(args.slice(1, 6)).toEqual([
      'playwright',
      'test',
      '--project=chromium',
      '--workers=1',
      '--pass-with-no-tests',
    ])
    expect(args.slice(6)).toEqual(['e2e/panel.spec.ts', '--reporter=dot'])
    expect(spawns[0].env.PATH).toMatch(/node_modules[/\\]\.bin.+\/bin$/)
    expect(logs).toEqual(['··\n'])
    const text = out.join('')
    expect(text).toContain('related-e2e: 4 changed test id(s)')
    expect(text).toContain('related-e2e: skipped 3 (flaky or changed)')
    expect(text).toContain('related-e2e: 1 passed (2.5s)')
  })

  it('reads ids from untracked src files and honours STRYKER_DIFF_BASE', () => {
    const { io, gitCalls, out } = harness({
      'e2e/panel.spec.ts': "getByTestId('fresh-id')",
    })

    expect(main(['--list'], { STRYKER_DIFF_BASE: 'phase' }, io)).toBe(0)

    expect(gitCalls[0]).toEqual(['merge-base', 'phase', 'HEAD'])
    expect(out.join('')).toContain('  e2e/panel.spec.ts (1: fresh-id)')
  })

  it('replays a range without skipping changed specs and caps via E2E_RELATED_MAX', () => {
    const { io, gitCalls, spawns, out } = harness()

    const code = main(
      ['--list', '--range', 'a..b'],
      { E2E_RELATED_MAX: '1' },
      io,
    )

    expect(code).toBe(0)
    expect(gitCalls).toContainEqual([
      'diff',
      '-U3',
      'a..b',
      '--',
      'src',
      'uikit/src',
    ])
    expect(gitCalls.some((args) => args[0] === 'merge-base')).toBe(false)
    expect(spawns).toEqual([])
    const text = out.join('')
    expect(text).toContain(
      'related-e2e: selected 1\n  e2e/changed.spec.ts (1: panel-row)',
    )
    expect(text).toContain('related-e2e: dropped 2 over the cap')
    expect(text).toContain(
      'related-e2e: skipped 1 (flaky or changed)\n  e2e/flaky.spec.ts',
    )
  })

  it('walks the changed and untracked files like the CI scope and says when CI runs the full suite', () => {
    const { io, gitCalls, out } = harness()

    expect(main(['--list'], {}, io)).toBe(0)

    expect(gitCalls).toContainEqual([
      'diff',
      '--name-only',
      '--no-renames',
      'base-sha',
    ])
    // No spec looks up what the untracked New.tsx renders: CI would run
    // the full suite; the local run still runs its ranked selection.
    expect(out.join('')).toContain(
      'related-e2e: CI runs the full suite (no spec reaches src/editor/New.tsx)\n',
    )
    expect(out.join('')).toContain(
      'related-e2e: selected 1\n  e2e/panel.spec.ts (1: panel-new)\n',
    )
  })

  it('reports no targets without running Playwright', () => {
    const { io, spawns, out } = harness({
      'e2e/panel.spec.ts': "getByTestId('nothing')",
    })

    expect(main([], {}, io)).toBe(0)

    expect(spawns).toEqual([])
    expect(out.join('')).toContain('related-e2e: no targets\n')
  })

  it('fails with the log tail when Playwright fails', () => {
    harness.result = {
      status: 1,
      stdout: Array.from({ length: 50 }, (_, i) => `line ${String(i)}`).join(
        '\n',
      ),
      stderr: '\nboom\n',
    }
    const { io, out } = harness()

    expect(main([], {}, io)).toBe(1)

    const text = out.join('')
    expect(text).not.toContain('line 10\n')
    expect(text).toContain('line 11\n')
    expect(text).toContain('boom\n')
    expect(text).toContain(
      'related-e2e: 1 failed (exit 1, 2.5s); full log: .cache/checks/e2e-related.log',
    )
  })
})

describe('extractSrcNames', () => {
  it('reads aria-label, title, name, label, placeholder and alt values', () => {
    const names = extractSrcNames([
      '<button aria-label="Close sheet">',
      "<Card title={'Print shops'} />",
      "{ name: 'Save PDF', label: 'Paper size' }",
      '<input placeholder="Search books" alt="Cover photo" />',
      "const words = { title: 'Done' }",
    ])

    expect([...names].sort()).toEqual([
      'Close sheet',
      'Cover photo',
      'Done',
      'Paper size',
      'Print shops',
      'Save PDF',
      'Search books',
    ])
  })

  it('reads JSX text on a tag line and on a line of its own', () => {
    const names = extractSrcNames([
      '<p className="x">The PDF was not saved</p>',
      '        <b>',
      '          Open the folder',
      '        </b>',
      '  return value',
    ])

    expect([...names].sort()).toEqual([
      'Open the folder',
      'The PDF was not saved',
    ])
  })

  it("reads the diff's own unit-test lookups", () => {
    const names = extractSrcNames([
      "screen.getByRole('button', { name: 'Save PDF' })",
      "expect(screen.getByText('18 pages, 1 MB')).toBeTruthy()",
      "screen.queryByLabelText('Shop name')",
      "within(card).getByTitle('Rename shop')",
    ])

    expect([...names].sort()).toEqual([
      '18 pages, 1 MB',
      'Rename shop',
      'Save PDF',
      'Shop name',
    ])
  })

  it('drops short values, templates and import paths', () => {
    const names = extractSrcNames([
      "{ name: 'OK' }",
      '{ title: `Page ${n}` }',
      "{ name: './fixtures/panel' }",
      "{ label: '@scope/pkg' }",
      "{ name: 'src/polka/finish' }",
      "{ name: '1234' }",
      "{ title: 'Saved in Family/exports.' }",
    ])

    expect([...names]).toEqual(['Saved in Family/exports.'])
  })
})

describe('extractE2eNames', () => {
  it('reads name, hasText and getByText/Label/Title/Placeholder/AltText literals', () => {
    const names = extractE2eNames(
      [
        "page.getByRole('button', { name: 'Save PDF' })",
        "page.locator('li', { hasText: 'Print shops' })",
        'page.getByText("Nothing is uploaded.")',
        "page.getByLabel('Paper size')",
        "page.getByTitle('Close sheet')",
        "page.getByPlaceholder('Search books')",
        "page.getByAltText('Cover photo')",
        "page.getByRole('link', { name: /^Show/ })",
        "aria-label='not a lookup'",
      ].join('\n'),
    )

    expect([...names].sort()).toEqual([
      'Close sheet',
      'Cover photo',
      'Nothing is uploaded.',
      'Paper size',
      'Print shops',
      'Save PDF',
      'Search books',
    ])
  })
})

describe('extractSrcClasses', () => {
  it('reads className tokens and quoted .class selectors', () => {
    const classes = extractSrcClasses([
      '<p className="pk-run-note mt-2">',
      "className={cn('pk-set-card', on && 'is-on')}",
      "root.closest('.pk-frame [data-x]')",
      "import './kit.css'",
      "const label = 'pk-plain-text'",
    ])

    expect([...classes].sort()).toEqual([
      'is-on',
      'mt-2',
      'pk-frame',
      'pk-run-note',
      'pk-set-card',
    ])
  })

  it('reads selector lines of a .css file and skips declarations and comments', () => {
    const classes = extractSrcClasses(
      [
        '.pk-sample,',
        '.pk-frame > .pk-slot:hover {',
        '  margin: 0.5rem;',
        '  background: url(font.woff2);',
        '/* .pk-comment */',
        'button.pk-tab {',
      ],
      true,
    )

    expect([...classes].sort()).toEqual([
      'pk-frame',
      'pk-sample',
      'pk-slot',
      'pk-tab',
    ])
  })
})

describe('extractE2eClasses', () => {
  it('reads .class selectors in quoted strings only', () => {
    const classes = extractE2eClasses(
      [
        "page.locator('.pk-frame')",
        'page.locator(`.pk-sheet .po-paper`)',
        "page.locator('button.pk-tab[aria-pressed]')",
        "import { x } from './fixtures/panel'",
        "const file = 'e2e/a.spec.ts'",
        'this.state.value',
      ].join('\n'),
    )

    expect([...classes].sort()).toEqual([
      'pk-frame',
      'pk-sheet',
      'pk-tab',
      'po-paper',
    ])
  })
})

describe('diffSignals', () => {
  it('reads lookups of all files, of uikit/src files alone, and src/<a>/<b> areas', () => {
    const signals = diffSignals(
      new Map([
        ['src/polka/finish/PdfCard.tsx', ['<p className="pk-run-note">']],
        ['src/polka/kit.css', ['.pk-root {']],
        ['uikit/src/book/Card.tsx', ['<b aria-label="Open cover" />']],
      ]),
    )

    expect([...signals.classes].sort()).toEqual(['pk-root', 'pk-run-note'])
    expect([...signals.names]).toEqual(['Open cover'])
    expect([...signals.kit.names]).toEqual(['Open cover'])
    expect([...signals.kit.classes]).toEqual([])
    expect([...signals.areas]).toEqual(['polka/finish'])
  })
})

describe('specInArea', () => {
  it('matches <a>-<b> spec names and <a><B> support files', () => {
    expect(
      specInArea('e2e/polka-finish-show.spec.ts', new Set(), 'polka/finish'),
    ).toBe(true)
    expect(
      specInArea('e2e/polka-finish.spec.ts', new Set(), 'polka/finish'),
    ).toBe(true)
    expect(
      specInArea('e2e/polka-finisher.spec.ts', new Set(), 'polka/finish'),
    ).toBe(false)
    expect(
      specInArea(
        'e2e/csp-connect.spec.ts',
        new Set(['e2e/fixtures/siteExport.ts']),
        'site/export',
      ),
    ).toBe(true)
    expect(
      specInArea(
        'e2e/csp-connect.spec.ts',
        new Set(['e2e/fixtures/siteExportMore.ts']),
        'site/export',
      ),
    ).toBe(false)
  })
})

describe('selectRelated by names, classes and areas', () => {
  const none = new Set()

  it('selects by name and class and says why', () => {
    const e2eFiles = new Map([
      [
        'e2e/sheet.spec.ts',
        "getByRole('button', { name: 'Save PDF' }); locator('.pk-sample')",
      ],
      ['e2e/other.spec.ts', "getByRole('button', { name: 'Open' })"],
    ])

    const { selected } = selectRelated({
      srcIds: none,
      names: new Set(['Save PDF']),
      classes: new Set(['pk-sample']),
      e2eFiles,
    })

    expect(selected).toEqual([
      { path: 'e2e/sheet.spec.ts', ids: ['class:pk-sample', 'name:Save PDF'] },
    ])
  })

  it('shows kit specs only the kit lookups', () => {
    const e2eFiles = new Map([
      ['e2e/kit-next-sheet.spec.ts', "getByText('Save PDF')"],
      ['e2e/polka-sheet.spec.ts', "getByText('Save PDF')"],
    ])
    const product = { srcIds: none, names: new Set(['Save PDF']), e2eFiles }

    const fromSrc = selectRelated({
      ...product,
      kit: { srcIds: none, names: new Set(), classes: new Set() },
    })
    const fromKit = selectRelated({
      ...product,
      kit: { srcIds: none, names: new Set(['Save PDF']), classes: new Set() },
    })

    expect(fromSrc.selected.map((s) => s.path)).toEqual([
      'e2e/polka-sheet.spec.ts',
    ])
    expect(fromKit.selected.map((s) => s.path)).toEqual([
      'e2e/kit-next-sheet.spec.ts',
      'e2e/polka-sheet.spec.ts',
    ])
  })

  it("adds the area's product specs, ranked one higher, never kit specs", () => {
    const e2eFiles = new Map([
      ['e2e/polka-finish-sheet.spec.ts', "getByText('Save PDF')"],
      ['e2e/polka-finish-show.spec.ts', "locator('.pk-frame')"],
      ['e2e/finish-old.spec.ts', "getByText('Save PDF')"],
      ['e2e/kit-polka-finish.spec.ts', "getByText('nothing')"],
    ])

    const { selected } = selectRelated({
      srcIds: none,
      names: new Set(['Save PDF']),
      kit: { srcIds: none, names: new Set(), classes: new Set() },
      areas: new Set(['polka/finish']),
      e2eFiles,
    })

    expect(selected).toEqual([
      {
        path: 'e2e/polka-finish-sheet.spec.ts',
        ids: ['area:polka/finish', 'name:Save PDF'],
      },
      { path: 'e2e/finish-old.spec.ts', ids: ['name:Save PDF'] },
      { path: 'e2e/polka-finish-show.spec.ts', ids: ['area:polka/finish'] },
    ])
  })

  it('lets a name more than 5 specs look up rank a spec but not select it', () => {
    const e2eFiles = new Map(
      ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => [
        `e2e/${n}.spec.ts`,
        n === 'a'
          ? "getByText('Rename'); getByText('Delete shop')"
          : "getByText('Rename')",
      ]),
    )

    const common = selectRelated({
      srcIds: none,
      names: new Set(['Rename', 'Delete shop']),
      e2eFiles,
    })
    const rare = selectRelated({
      srcIds: none,
      names: new Set(['Rename']),
      e2eFiles: new Map([...e2eFiles].slice(0, 5)),
    })

    expect(common.selected).toEqual([
      { path: 'e2e/a.spec.ts', ids: ['name:Delete shop', 'name:Rename'] },
    ])
    expect(rare.selected).toHaveLength(5)
  })
})

describe('main --range replays', () => {
  const ROOT = join(import.meta.dirname, '..')

  /**
   * `main --list --range` over a diff excerpt, against the repo's own
   * sources and e2e files. `changed` is the range's file list (default:
   * the files of the diff); `specs` adds e2e files the range added (by
   * path, their text).
   * @param {string} diff
   * @param {{ changed?: string[], specs?: Record<string, string> }} [extra]
   */
  function replay(diff, extra = {}) {
    const added = extra.specs ?? {}
    const changed =
      extra.changed ??
      [...diff.matchAll(/^diff --git a\/\S+ b\/(\S+)$/gm)].map((m) => m[1])
    const out = []
    const code = main(
      ['--list', '--range', 'base..head'],
      {},
      {
        git: (args) => {
          if (args[1] === '--name-only') return [changed.join('\n')]
          if (args[0] === 'diff') return [diff]
          const result = spawnSync('git', args, {
            cwd: ROOT,
            encoding: 'utf8',
            maxBuffer: 64 * 1024 * 1024,
          })
          if (args.join(' ') === 'ls-files -- e2e') {
            return [`${result.stdout}${Object.keys(added).join('\n')}\n`]
          }
          return [result.stdout]
        },
        readFile: (path) =>
          added[path] ?? readFileSync(join(ROOT, path), 'utf8'),
        loadFlaky: () => [],
        write: (text) => out.push(text),
      },
    )
    expect(code).toBe(0)
    return out.join('')
  }

  /**
   * The spec paths of one `related-e2e:` list (`selected`, `CI only`, …).
   * @param {string} text
   * @param {string} heading
   */
  function listed(text, heading) {
    const lines = text.split('\n')
    const at = lines.findIndex((line) =>
      line.startsWith(`related-e2e: ${heading} `),
    )
    if (at === -1) return []
    const rows = []
    for (const line of lines.slice(at + 1)) {
      if (!line.startsWith('  e2e/')) break
      rows.push(line.trim().split(' ')[0])
    }
    return rows
  }

  it('#1532 (site-page-numbers): polka-site-reader.spec.ts, which CI failed and the old run left out', () => {
    // The push CI failed (75b3587): no e2e spec of its own changed yet; the
    // old local run selected 0 (no test id, name or class it could match).
    const text = replay('', {
      changed: [
        'e2e/site-page-numbers.spec.ts',
        'src/shelf/model/bookOf.test.ts',
        'src/shelf/model/bookOf.ts',
        'src/shelf/model/kitShape.ts',
        'uikit/src/shelf/site/book3d.pages.test.ts',
        'uikit/src/shelf/site/book3d.ts',
        'uikit/src/shelf/site/engine.ts',
        'uikit/src/shelf/site/reader.ts',
      ],
    })

    const selected = listed(text, 'selected')
    expect(selected.length).toBeLessThanOrEqual(12)
    expect(selected).toContain('e2e/polka-site-reader.spec.ts')
    expect(text).toMatch(
      /\n {2}e2e\/polka-site-reader\.spec\.ts \(via [^)]*reach:uikit\/src\/shelf\/site\/reader\.ts/,
    )
    expect(selected).not.toContain('e2e/polka-thumbs-fling.spec.ts')
    expect(listed(text, 'CI only')).toEqual(['e2e/polka-thumbs-fling.spec.ts'])
  })

  it('#1541 (editor-opens-at-first-photo): polka-tray-file-names and polka-import-errors, which CI failed', () => {
    // The push CI failed (24078a36a855): the old local run selected 3
    // start specs. Its new spec drives the import through the same support
    // files as the two that broke (`kin:`); it is not on main, so its
    // imports stand in for it.
    const text = replay('', {
      changed: [
        'e2e/kit-start-looking-line.spec.ts',
        'e2e/polka-first-photo-open.spec.ts',
        'openspec/specs/session-state/spec.md',
        'src/assets/fsa/fsaAssetSource.ts',
        'src/assets/importablePhoto.ts',
        'src/assets/index.ts',
        'src/assets/scan.worker.test.ts',
        'src/assets/scan.worker.ts',
        'src/assets/scanClient.ts',
        'src/assets/scanPortions.test.ts',
        'src/assets/scanWalk.ts',
        'src/editor/session/bookFromFolder.test.ts',
        'src/editor/session/bookFromFolder.ts',
        'src/polka/kitStart.test.ts',
        'src/polka/kitStart.ts',
        'src/polka/start/BooksScreen.test.tsx',
        'src/polka/start/BooksScreen.tsx',
        'src/polka/start/FirstRunScreen.test.tsx',
        'src/polka/start/FirstRunScreen.tsx',
        'src/polka/start/useMakeBook.test.ts',
        'src/polka/start/useMakeBook.ts',
        'uikit/src/frame/TrayReading/readingCount.test.ts',
        'uikit/src/frame/TrayReading/readingCount.ts',
        'uikit/src/start/LookingLine/LookingLine.tsx',
        'uikit/src/start/demo/FirstRunDemo.tsx',
        'uikit/src/start/demo/state.ts',
        'uikit/src/start/scenarios/open-save-project/08-looking-for-photos.tsx',
      ],
      specs: {
        'e2e/polka-first-photo-open.spec.ts': [
          "import type { Page } from '@playwright/test'",
          "import { expect, test } from './fixtures/coverage'",
          "import { bookOf, startBook, tray } from './fixtures/polkaImport'",
          "import { smoothJpeg } from './fixtures/polkaPhotoPipeline'",
        ].join('\n'),
        'e2e/kit-start-looking-line.spec.ts':
          "import { expect, test } from './fixtures/coverage'",
      },
    })

    const selected = listed(text, 'selected')
    expect(selected.length).toBeLessThanOrEqual(12)
    expect(selected).toContain('e2e/polka-tray-file-names.spec.ts')
    expect(selected).toContain('e2e/polka-import-errors.spec.ts')
    expect(text).toMatch(
      /\n {2}e2e\/polka-import-errors\.spec\.ts \(\d+: [^)]*kin:e2e\/fixtures\/polkaImport\.ts[^)]*\) via [^\n]*reach:src\/editor\/session\/bookFromFolder\.ts/,
    )
    expect(selected).not.toContain('e2e/polka-thumbs-fling.spec.ts')
    expect(listed(text, 'CI only')).toEqual(['e2e/polka-thumbs-fling.spec.ts'])
    expect(text).toMatch(/related-e2e: dropped \d+ over the cap\n/)
  })

  it('#1247 (polka-finish-pdf): the Finish sheet specs it broke in CI', () => {
    const text = replay(
      [
        fileDiff('src/polka/finish/PdfCard.test.tsx', [
          '@@ -1,2 +1,2 @@',
          "+      screen.getByRole('button', { name: 'Save PDF' }).hasAttribute('disabled'),",
          "     expect(screen.getByText('Nothing is uploaded.')).toBeTruthy()",
        ]),
        fileDiff('src/polka/finish/PdfCard.tsx', [
          '@@ -1,2 +1,2 @@',
          '+        <ResultList rows={shown.files} label={W.files} />',
          '+        <p className="pk-run-note">',
        ]),
      ].join('\n'),
    )

    expect(text).toContain('related-e2e: 2 name(s), 1 class(es), 1 area(s)')
    expect(text).toMatch(
      /\n {2}e2e\/polka-finish-sheet\.spec\.ts \(\d+: [^)]*name:Save PDF/,
    )
    expect(text).toMatch(
      /\n {2}e2e\/polka-finish-show\.spec\.ts \(\d+: [^)]*area:polka\/finish/,
    )
    expect(text).not.toContain('e2e/kit-next-')
  })

  it('#1201 (polka-site-tree): the export specs it broke in CI', () => {
    const text = replay(
      fileDiff('src/site/export/buildSiteTree.ts', [
        '@@ -63,2 +65,3 @@ async function sha256Hex(bytes: Uint8Array): Promise<string> {',
        " const DEFAULT_SITE: SiteMeta = { title: 'Polka' }",
        '+/** Hosts a site never names as the app that wrote it. */',
        "+const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])",
      ]),
    )

    // The old csp-connect / in-app-publish specs went with the old interface
    // (polka-only); their Polka twins reach the same export fixture.
    expect(text).toMatch(
      /\n {2}e2e\/polka-csp-connect\.spec\.ts \(\d+: [^)]*area:site\/export/,
    )
    expect(text).toMatch(
      /\n {2}e2e\/polka-site-export\.spec\.ts \(\d+: [^)]*area:site\/export/,
    )
  })
})

describe('sharedGround', () => {
  it.each([
    'playwright.config.ts',
    'vite.config.ts',
    'uikit/vite.config.ts',
    'tsconfig.e2e.json',
    'package.json',
    'uikit/package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    '.nvmrc',
    'index.html',
    'uikit/index.html',
    'public/fonts/fonts.css',
    'uikit/public/x.png',
    'styles/tokens.css',
    'uikit/src/styles/tokens.css',
    'src/editor/editorChromeTokens.ts',
    'src/main.tsx',
    'src/App.tsx',
    'src/testFixtures/library.ts',
    'quality/gates.json',
    '.github/workflows/integration.yml',
    '.github/actions/setup/action.yml',
    'scripts/e2e-related.mjs',
    'scripts/e2e-shard.mjs',
    'e2e/fixtures/samplePhotos.ts',
    'e2e/helpers.ts',
  ])('%s runs the full suite', (path) => {
    expect(sharedGround(path)).toBe(true)
  })

  it.each([
    'docs/agent-loop.md',
    'openspec/changes/x/proposal.md',
    'src/polka/editor/tray/TrayHost.tsx',
    'src/editor/Filmstrip.css',
    'uikit/src/masters/MasterSurface/insets.ts',
    'scripts/e2e-related.test.mjs',
    'scripts/unit-changed.mjs',
    '.github/workflows/perf.yml',
    'e2e/polka-tray.spec.ts',
    'e2e/kit/kit-a.spec.ts',
    'playwright.burn-in-proof.config.ts',
  ])('%s is scoped', (path) => {
    expect(sharedGround(path)).toBe(false)
  })
})

describe('scopeSpecs', () => {
  const e2eFiles = new Map([
    ['e2e/a.spec.ts', "getByTestId('panel-new')"],
    ['e2e/b.spec.ts', "getByTestId('other')"],
    ['e2e/c.spec.ts', "getByTestId('panel-new')"],
    ['e2e/flaky.spec.ts', "getByTestId('panel-new')"],
    ['e2e/fixtures/f.ts', ''],
  ])
  const signals = diffSignals(hunkLinesByFile(PANEL_DIFF))
  const flaky = new Set(['e2e/flaky.spec.ts'])

  it('a shared-ground file in the diff selects the full suite', () => {
    const result = scopeSpecs({
      changed: ['src/editor/Panel.tsx', 'playwright.config.ts'],
      signals,
      e2eFiles,
      flaky,
    })

    expect(result).toEqual({
      full: true,
      shared: ['playwright.config.ts'],
      wide: [],
      unreached: [],
      idle: [],
      specs: ['e2e/a.spec.ts', 'e2e/b.spec.ts', 'e2e/c.spec.ts'],
      selected: [],
    })
  })

  it('full asks for the full suite without a diff', () => {
    const result = scopeSpecs({
      changed: [],
      signals: diffSignals(new Map()),
      e2eFiles,
      flaky,
      full: true,
    })

    expect(result.full).toBe(true)
    expect(result.shared).toEqual([])
  })

  it('selects changed specs and every related spec, uncapped, flaky left out', () => {
    const result = scopeSpecs({
      changed: ['src/editor/Panel.tsx', 'e2e/b.spec.ts', 'e2e/flaky.spec.ts'],
      signals,
      e2eFiles,
      flaky,
    })

    expect(result.full).toBe(false)
    expect(result.selected).toEqual([
      { path: 'e2e/a.spec.ts', ids: ['panel-new'] },
      { path: 'e2e/b.spec.ts', ids: ['changed'] },
      { path: 'e2e/c.spec.ts', ids: ['panel-new'] },
    ])
  })

  it('a changed spec that is also related keeps both reasons', () => {
    const result = scopeSpecs({
      changed: ['e2e/a.spec.ts'],
      signals,
      e2eFiles,
      flaky,
    })

    expect(result.selected[0]).toEqual({
      path: 'e2e/a.spec.ts',
      ids: ['changed', 'panel-new'],
    })
  })

  it('a docs-only diff selects nothing', () => {
    const result = scopeSpecs({
      changed: ['docs/agent-loop.md'],
      signals: diffSignals(new Map()),
      e2eFiles,
      flaky,
    })

    expect(result).toMatchObject({ full: false, selected: [] })
  })
})

describe('shardCount', () => {
  const all = Array.from({ length: 32 }, (_, i) => `e2e/s${String(i)}.spec.ts`)
  /** Every spec 10 s over two locations; s0 alone 160 s. */
  const durations = Object.fromEntries(
    all.flatMap((path, i) => {
      const file = path.slice('e2e/'.length)
      return i === 0
        ? [[`${file}:1`, 160]]
        : [
            [`${file}:1`, 4],
            [`${file}:9`, 6],
          ]
    }),
  )
  // Full suite: 160 + 31 × 10 = 470 s → 29.375 s a shard.

  it('an empty selection still gets one shard', () => {
    expect(shardCount([], all, durations)).toBe(1)
  })

  it('scales with recorded seconds, rounding up', () => {
    expect(shardCount(['e2e/s1.spec.ts'], all, durations)).toBe(1)
    expect(shardCount(all.slice(1, 4), all, durations)).toBe(2)
    expect(shardCount(all.slice(1, 7), all, durations)).toBe(3)
  })

  it('never more shards than specs', () => {
    expect(shardCount(['e2e/s0.spec.ts'], all, durations)).toBe(1)
    expect(shardCount(all.slice(0, 2), all, durations)).toBe(2)
  })

  it('caps at MAX_SHARDS', () => {
    expect(shardCount(all, all, durations)).toBe(MAX_SHARDS)
  })

  it('an unrecorded spec weighs the mean recorded spec', () => {
    const extra = [...all, 'e2e/new.spec.ts']
    // Mean 470 / 32 ≈ 14.7 s; full ≈ 484.7 s → 30.3 s a shard.
    expect(
      shardCount(['e2e/new.spec.ts', 'e2e/s1.spec.ts'], extra, durations),
    ).toBe(1)
    expect(
      shardCount(['e2e/new.spec.ts', ...all.slice(1, 3)], extra, durations),
    ).toBe(2)
  })

  it('no records at all: every spec weighs the same', () => {
    expect(shardCount(all.slice(0, 2), all, {})).toBe(1)
    expect(shardCount(all.slice(0, 3), all, {})).toBe(2)
  })
})

describe('main --scope', () => {
  const files = {
    'e2e/panel.spec.ts': "getByTestId('panel-new')",
    'e2e/other.spec.ts': "getByTestId('other')",
    'e2e/flaky.spec.ts': "getByTestId('panel-row')",
    'e2e/burn-in-fixtures/x.spec.ts': "getByTestId('panel-new')",
    'e2e/fixtures/f.ts': '',
    'e2e/notes.md': '',
    'src/editor/Lonely.tsx':
      'export const L = () => <i className="pk-lonely" />',
    'src/editor/types.ts': 'export type T = 1',
    '.github/e2e-shard-durations.json': JSON.stringify({
      'panel.spec.ts:3': 10,
      'other.spec.ts:3': 10,
    }),
  }

  /** @param {string[]} changed */
  function run(argv, changed, env = {}) {
    /** @type {string[][]} */
    const gitCalls = []
    const out = []
    /** @type {[string, string][]} */
    const outputs = []
    const code = main(argv, env, {
      git: (args) => {
        gitCalls.push(args)
        if (args[0] === 'merge-base') return ['base-sha\n']
        if (args[1] === '--name-only') return [changed.join('\n')]
        if (args[1] === '-U3') {
          return [changed.includes('src/editor/Panel.tsx') ? PANEL_DIFF : '']
        }
        if (args.join(' ') === 'ls-files -- e2e') {
          return [
            Object.keys(files)
              .filter((p) => p.startsWith('e2e/'))
              .join('\n'),
          ]
        }
        if (args.join(' ') === 'ls-files -- src uikit/src') {
          return [
            Object.keys(files)
              .filter((p) => p.startsWith('src/'))
              .join('\n'),
          ]
        }
        return ['']
      },
      readFile: (path) =>
        /** @type {Record<string, string>} */ (files)[path] ?? '',
      loadFlaky: () => ['e2e/flaky.spec.ts'],
      write: (text) => out.push(text),
      appendOutput: (path, text) => outputs.push([path, text]),
    })
    return { code, gitCalls, text: out.join(''), outputs }
  }

  it('writes the related specs as exact filters, diffing vs the merge-base of --base', () => {
    const { code, gitCalls, text, outputs } = run(
      ['--scope', '--base', 'origin/main', '--output', 'gh-out'],
      ['src/editor/Panel.tsx'],
    )

    expect(code).toBe(0)
    expect(gitCalls).toContainEqual(['merge-base', 'origin/main', 'HEAD'])
    expect(gitCalls).toContainEqual([
      'diff',
      '--name-only',
      '--no-renames',
      'base-sha',
    ])
    expect(gitCalls).toContainEqual([
      'diff',
      '-U3',
      'base-sha',
      '--',
      'src',
      'uikit/src',
    ])
    expect(text).toBe(
      'e2e-scope: 1 of 2 specs in 1 shard(s)\n  e2e/panel.spec.ts (panel-new)\n',
    )
    expect(outputs).toEqual([
      [
        'gh-out',
        [
          'full=false',
          'count=1',
          'total=2',
          'shards=[1]',
          'specs=/e2e/panel\\.spec\\.ts$',
          '',
        ].join('\n'),
      ],
    ])
  })

  it('a docs-only diff writes count 0 and one shard', () => {
    const { outputs, text } = run(
      ['--scope', '--range', 'a..b', '--output', 'gh-out'],
      ['docs/agent-loop.md'],
    )

    expect(text).toBe('e2e-scope: 0 of 2 specs in 1 shard(s)\n')
    expect(outputs[0][1]).toBe(
      'full=false\ncount=0\ntotal=2\nshards=[1]\nspecs=\n',
    )
  })

  it('--range replays a past diff without a merge-base', () => {
    const { gitCalls } = run(['--scope', '--range', 'a..b'], ['docs/x.md'])

    expect(gitCalls.some((args) => args[0] === 'merge-base')).toBe(false)
    expect(gitCalls).toContainEqual([
      'diff',
      '--name-only',
      '--no-renames',
      'a..b',
    ])
  })

  it('without --base it takes STRYKER_DIFF_BASE, then origin/main', () => {
    expect(
      run(['--scope'], [], { STRYKER_DIFF_BASE: 'phase' }).gitCalls,
    ).toContainEqual(['merge-base', 'phase', 'HEAD'])
    expect(run(['--scope'], []).gitCalls).toContainEqual([
      'merge-base',
      'origin/main',
      'HEAD',
    ])
  })

  it('a shared-ground file writes the full suite in all shards', () => {
    const { outputs, text } = run(
      ['--scope', '--output', 'gh-out'],
      ['src/editor/Panel.tsx', 'e2e/fixtures/f.ts'],
    )

    expect(text).toBe(
      'e2e-scope: full suite, 2 specs in 16 shards (shared ground: e2e/fixtures/f.ts)\n',
    )
    expect(outputs[0][1]).toBe(
      'full=true\ncount=2\ntotal=2\nshards=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]\nspecs=\n',
    )
  })

  it('--full needs no diff', () => {
    const { gitCalls, text } = run(['--scope', '--full'], [])

    expect(gitCalls.some((args) => args[0] === 'diff')).toBe(false)
    expect(text).toBe(
      'e2e-scope: full suite, 2 specs in 16 shards (full run)\n',
    )
  })

  it('product code no spec reaches runs the full suite and says why', () => {
    const { outputs, text } = run(
      ['--scope', '--output', 'gh-out'],
      ['src/editor/Lonely.tsx'],
    )

    expect(text).toBe(
      'e2e-scope: full suite, 2 specs in 16 shards (no spec reaches src/editor/Lonely.tsx)\n',
    )
    expect(outputs[0][1]).toContain('full=true\ncount=2\n')
  })

  it('names a file with no runtime importer instead of running it', () => {
    const { outputs, text } = run(
      ['--scope', '--output', 'gh-out'],
      ['src/editor/types.ts'],
    )

    expect(text).toBe(
      'e2e-scope: 0 of 2 specs in 1 shard(s)\ne2e-scope: no runtime importer, no spec to run: src/editor/types.ts\n',
    )
    expect(outputs[0][1]).toContain('full=false\ncount=0\n')
  })
})

describe('isProduct', () => {
  it('is app code under src/ or uikit/src/, not tests, helpers or types', () => {
    expect(isProduct('src/editor/isTypingTarget.ts')).toBe(true)
    expect(isProduct('src/polka/Tray.tsx')).toBe(true)
    expect(isProduct('uikit/src/ui/Field/Field.css')).toBe(true)
    expect(isProduct('src/editor/isTypingTarget.test.ts')).toBe(false)
    expect(isProduct('src/core/testing/fixtures.ts')).toBe(false)
    expect(isProduct('src/project/fsa/dir.test-helpers.ts')).toBe(false)
    expect(isProduct('src/vite-env.d.ts')).toBe(false)
    expect(isProduct('scripts/e2e-related.mjs')).toBe(false)
    expect(isProduct('e2e/polka-tray.spec.ts')).toBe(false)
  })
})

describe('importersOf', () => {
  it('follows value, CSS, dynamic, worker and @import edges, not type-only ones', () => {
    const importers = importersOf(
      new Map([
        ['src/a/key.ts', 'export const k = 1'],
        [
          'src/a/Panel.tsx',
          [
            "import { k } from './key'",
            "import './Panel.css'",
            "import type { T } from './types'",
            "import W from './work.ts?worker'",
          ].join('\n'),
        ],
        ['src/a/Panel.css', "@import './base.css';\n.pk-panel {}"],
        ['src/a/base.css', ''],
        ['src/a/types.ts', 'export type T = 1'],
        [
          'src/a/lazy.tsx',
          [
            "const P = lazy(() => import('./Panel'))",
            "const w = new Worker(new URL('./work.ts', import.meta.url))",
          ].join('\n'),
        ],
        ['src/a/work.ts', "import { k } from './key.js'"],
        ['src/b/index.ts', ''],
        ['src/b/user.ts', "export * from '../b'"],
      ]),
    )

    expect(Object.fromEntries(importers)).toEqual({
      'src/a/key.ts': ['src/a/Panel.tsx', 'src/a/work.ts'],
      'src/a/Panel.css': ['src/a/Panel.tsx'],
      'src/a/work.ts': ['src/a/Panel.tsx', 'src/a/lazy.tsx'],
      'src/a/base.css': ['src/a/Panel.css'],
      'src/a/Panel.tsx': ['src/a/lazy.tsx'],
      'src/b/index.ts': ['src/b/user.ts'],
    })
  })
})

describe('reachOf', () => {
  const importers = new Map([
    ['key.ts', ['A.tsx', 'hook.ts']],
    ['hook.ts', ['B.tsx']],
    ['B.tsx', ['App.tsx']],
    ['x.ts', ['y.ts']],
    ['y.ts', ['x.ts']],
  ])

  it('walks importers up to the files that render', () => {
    const renders = (/** @type {string} */ path) =>
      path === 'A.tsx' || path === 'B.tsx'

    expect([...reachOf('key.ts', importers, renders)]).toEqual([
      'key.ts',
      'A.tsx',
      'hook.ts',
      'B.tsx',
    ])
    expect([...reachOf('B.tsx', importers, renders)]).toEqual(['B.tsx'])
  })

  it('ends on an import cycle', () => {
    expect([...reachOf('x.ts', importers, () => false)]).toEqual([
      'x.ts',
      'y.ts',
    ])
  })
})

describe('indexSpecs', () => {
  it('joins what a spec and its support files look up', () => {
    const [spec] = indexSpecs(
      new Map([
        [
          'e2e/a.spec.ts',
          "import { open } from './fixtures/open'\ngetByTestId('a')",
        ],
        [
          'e2e/fixtures/open.ts',
          "page.locator('.pk-open').getByRole('button', { name: 'Open book' })",
        ],
      ]),
    )

    expect(spec).toEqual({
      path: 'e2e/a.spec.ts',
      reached: new Set(['e2e/a.spec.ts', 'e2e/fixtures/open.ts']),
      refs: new Set(['a']),
      names: new Set(['Open book']),
      classes: new Set(['pk-open']),
    })
  })
})

describe('scopeSpecs reach', () => {
  const sources = new Map([
    ['src/a/key.ts', 'export const isKey = () => true'],
    ['src/a/useKeys.ts', "import { isKey } from './key'"],
    [
      'src/a/Inner.tsx',
      'import { useKeys } from \'./useKeys\'\nreturn <b className="pk-inner" />',
    ],
    [
      'src/a/Panel.tsx',
      'import { Inner } from \'./Inner\'\nreturn <div className="pk-panel" />',
    ],
    ['src/a/Lonely.tsx', 'export const L = () => <i className="pk-lonely" />'],
    ['src/a/types.ts', 'export type T = 1'],
    ['uikit/src/ui/Chip.tsx', 'return <span className="pk-chip" />'],
    [
      'src/a/Shelf.tsx',
      'import { Chip } from \'../../uikit/src/ui/Chip\'\nreturn <ul aria-label="Shelf" />',
    ],
  ])

  /**
   * @param {string[]} changed
   * @param {Record<string, string>} specs
   * @param {{ flaky?: string[], maxReach?: number }} [extra]
   */
  function scope(changed, specs, extra = {}) {
    return scopeSpecs({
      changed,
      signals: diffSignals(new Map()),
      e2eFiles: new Map(Object.entries(specs)),
      flaky: new Set(extra.flaky ?? []),
      sources,
      maxReach: extra.maxReach,
    })
  }

  const SPECS = {
    'e2e/panel.spec.ts': "page.locator('.pk-panel')",
    'e2e/other.spec.ts': "getByTestId('other')",
    'e2e/kit-panel.spec.ts': "page.locator('.pk-panel')",
  }

  it('finds the spec of the component a changed module shows through', () => {
    const result = scope(['src/a/key.ts'], SPECS)

    expect(result.full).toBe(false)
    expect(result.selected).toEqual([
      { path: 'e2e/panel.spec.ts', ids: ['reach:src/a/key.ts'] },
    ])
  })

  it('a kit spec sees only what the reach finds under uikit/', () => {
    const result = scope(['uikit/src/ui/Chip.tsx'], {
      'e2e/kit-chip.spec.ts': "page.locator('.pk-chip')",
      'e2e/shelf.spec.ts': "getByLabel('Shelf')",
      'e2e/kit-shelf.spec.ts': "getByLabel('Shelf')",
    })

    expect(result.selected.map((s) => s.path)).toEqual(['e2e/kit-chip.spec.ts'])
    const viaShelf = scope(['src/a/Shelf.tsx'], {
      'e2e/shelf.spec.ts': "getByLabel('Shelf')",
      'e2e/kit-shelf.spec.ts': "getByLabel('Shelf')",
    })
    expect(viaShelf.selected.map((s) => s.path)).toEqual(['e2e/shelf.spec.ts'])
  })

  it('a class many specs look up still selects them through the reach', () => {
    const many = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [
        `e2e/p${String(i)}.spec.ts`,
        "page.locator('.pk-panel')",
      ]),
    )

    expect(scope(['src/a/key.ts'], many).selected).toHaveLength(7)
  })

  it('a name many specs share does not select through the reach', () => {
    const many = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [
        `e2e/s${String(i)}.spec.ts`,
        "getByLabel('Shelf')",
      ]),
    )

    const result = scope(['src/a/Shelf.tsx'], many)

    expect(result.selected).toEqual([])
    expect(result).toMatchObject({ full: true, unreached: ['src/a/Shelf.tsx'] })
  })

  it('walks past a component no spec looks into', () => {
    const result = scope(['src/a/Inner.tsx'], SPECS)

    expect(result.selected.map((s) => s.path)).toEqual(['e2e/panel.spec.ts'])
  })

  it('runs the full suite for a file that reaches too far, naming it', () => {
    const result = scope(['src/a/key.ts'], SPECS, { maxReach: 3 })

    expect(result).toMatchObject({
      full: true,
      wide: [{ path: 'src/a/key.ts', reached: 4 }],
      selected: [],
    })
    expect(MAX_REACH).toBe(200)
  })

  it('runs the full suite for a product file no spec reaches', () => {
    const result = scope(['src/a/Lonely.tsx', 'src/a/key.ts'], SPECS)

    expect(result).toMatchObject({
      full: true,
      unreached: ['src/a/Lonely.tsx'],
    })
    expect(result.specs).toEqual([
      'e2e/kit-panel.spec.ts',
      'e2e/other.spec.ts',
      'e2e/panel.spec.ts',
    ])
  })

  it('names a module no product file imports at runtime without running it', () => {
    const result = scope(['src/a/types.ts'], SPECS)

    expect(result).toMatchObject({
      full: false,
      idle: ['src/a/types.ts'],
      selected: [],
    })
  })

  it('counts a file only a flaky spec reaches as reached', () => {
    const result = scope(['src/a/key.ts'], SPECS, {
      flaky: ['e2e/panel.spec.ts'],
    })

    expect(result).toMatchObject({ full: false, unreached: [], selected: [] })
  })

  it('does not walk a deleted file or a unit test', () => {
    const result = scope(['src/a/gone.ts', 'src/a/key.test.ts'], SPECS)

    expect(result).toMatchObject({ full: false, unreached: [], selected: [] })
  })
})

describe('localSelection', () => {
  const sources = new Map([
    ['src/a/key.ts', 'export const isKey = () => true'],
    [
      'src/a/Panel.tsx',
      'import { isKey } from \'./key\'\nreturn <div className="pk-panel pk-row" />',
    ],
  ])
  // Paths sort against the rank: the order below is not the path order.
  const e2eFiles = new Map([
    ['e2e/x-panel.spec.ts', "page.locator('.pk-panel')"],
    ['e2e/y-deep.spec.ts', "page.locator('.pk-panel .pk-row')"],
    [
      'e2e/z-word.spec.ts',
      "page.locator('.pk-panel')\ngetByTestId('panel-new')",
    ],
    ['e2e/a-word-only.spec.ts', "getByTestId('panel-new')"],
    ['e2e/polka-thumbs-fling.spec.ts', "page.locator('.pk-panel')"],
    ['e2e/flaky.spec.ts', "page.locator('.pk-panel')"],
    ['e2e/other.spec.ts', "getByTestId('other')"],
  ])
  const signals = diffSignals(hunkLinesByFile(PANEL_DIFF))

  it('ranks reached specs before word matches: more words, then deeper, then path; names what it leaves out', () => {
    const result = localSelection({
      changed: ['src/a/key.ts'],
      signals,
      e2eFiles,
      sources,
      skip: new Set(['e2e/flaky.spec.ts']),
    })

    expect(result.selected).toEqual([
      { path: 'e2e/z-word.spec.ts', ids: ['panel-new', 'reach:src/a/key.ts'] },
      { path: 'e2e/y-deep.spec.ts', ids: ['reach:src/a/key.ts'] },
      { path: 'e2e/x-panel.spec.ts', ids: ['reach:src/a/key.ts'] },
      { path: 'e2e/a-word-only.spec.ts', ids: ['panel-new'] },
    ])
    expect(result.dropped).toEqual([])
    expect(result.skipped).toEqual(['e2e/flaky.spec.ts'])
    expect(result.ciOnly).toEqual(['e2e/polka-thumbs-fling.spec.ts'])
    expect(result.full).toBe(false)
    expect(result.why).toEqual([])
  })

  it('one cap for reached and word specs: the rest is dropped in rank order', () => {
    const result = localSelection({
      changed: ['src/a/key.ts'],
      signals,
      e2eFiles,
      sources,
      max: 1,
    })

    expect(result.selected.map((s) => s.path)).toEqual(['e2e/z-word.spec.ts'])
    expect(result.dropped.map((s) => s.path)).toEqual([
      'e2e/y-deep.spec.ts',
      'e2e/flaky.spec.ts',
      'e2e/x-panel.spec.ts',
      'e2e/a-word-only.spec.ts',
    ])
  })

  it('on shared ground still ranks the reach and says why CI runs the full suite', () => {
    const result = localSelection({
      changed: ['src/a/key.ts', 'playwright.config.ts'],
      signals: diffSignals(new Map()),
      e2eFiles,
      sources,
      ciOnly: new Set(),
    })

    expect(result.full).toBe(true)
    expect(result.why).toEqual(['shared ground: playwright.config.ts'])
    expect(result.selected.map((s) => s.path)).toEqual([
      'e2e/y-deep.spec.ts',
      'e2e/flaky.spec.ts',
      'e2e/polka-thumbs-fling.spec.ts',
      'e2e/x-panel.spec.ts',
      'e2e/z-word.spec.ts',
    ])
  })

  it("ranks a spec higher for each support file it shares with the diff's changed specs", () => {
    const files = new Map([
      ['e2e/new.spec.ts', "import { a } from './fixtures/flow'"],
      [
        'e2e/kin.spec.ts',
        "import { a } from './fixtures/flow'\npage.locator('.pk-panel')",
      ],
      ['e2e/panel.spec.ts', "page.locator('.pk-panel')"],
      ['e2e/fixtures/flow.ts', ''],
      ...['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map(
        (name) => /** @type {[string, string]} */ ([`e2e/${name}.spec.ts`, '']),
      ),
    ])

    const result = localSelection({
      changed: ['src/a/key.ts', 'e2e/new.spec.ts'],
      signals: diffSignals(new Map()),
      e2eFiles: files,
      sources,
      skip: new Set(['e2e/new.spec.ts']),
    })

    expect(result.selected).toEqual([
      {
        path: 'e2e/kin.spec.ts',
        ids: ['kin:e2e/fixtures/flow.ts', 'reach:src/a/key.ts'],
      },
      { path: 'e2e/panel.spec.ts', ids: ['reach:src/a/key.ts'] },
    ])
    expect(result.skipped).toEqual(['e2e/new.spec.ts'])
  })
})

describe('kinOf', () => {
  it('names the support files a spec shares with a changed spec, not ones most specs import', () => {
    const files = new Map([
      [
        'e2e/new.spec.ts',
        "import { t } from './fixtures/coverage'\nimport { a } from './fixtures/flow'",
      ],
      [
        'e2e/kin.spec.ts',
        "import { t } from './fixtures/coverage'\nimport { a } from './fixtures/flow'",
      ],
      ['e2e/far.spec.ts', "import { t } from './fixtures/coverage'"],
      ['e2e/x.spec.ts', "import { t } from './fixtures/coverage'"],
      ['e2e/fixtures/coverage.ts', ''],
      ['e2e/fixtures/flow.ts', ''],
      ...['p1', 'p2', 'p3', 'p4', 'p5'].map(
        (name) => /** @type {[string, string]} */ ([`e2e/${name}.spec.ts`, '']),
      ),
    ])

    // coverage: 4 of 9 specs import it (over a quarter); flow: 2 of 9.
    const kin = kinOf(['e2e/new.spec.ts', 'src/a/key.ts'], files)

    expect([...kin]).toEqual([
      ['e2e/new.spec.ts', ['kin:e2e/fixtures/flow.ts']],
      ['e2e/kin.spec.ts', ['kin:e2e/fixtures/flow.ts']],
    ])
    expect(kinOf(['src/a/key.ts'], files).size).toBe(0)
  })
})

describe('fullReasons', () => {
  it('names shared ground, wide files and unreached files as the CI summary does', () => {
    expect(
      fullReasons({
        shared: ['package.json'],
        wide: [{ path: 'src/photo/assetPool.ts', reached: 230 }],
        unreached: ['src/a/x.ts', 'src/a/y.ts'],
      }),
    ).toEqual([
      'shared ground: package.json',
      'src/photo/assetPool.ts reaches 230 files (over 200)',
      'no spec reaches src/a/x.ts, src/a/y.ts',
    ])
    expect(fullReasons({ shared: [], wide: [], unreached: [] })).toEqual([])
  })
})

describe('main --scope replays of PRs that broke main', () => {
  const ROOT = join(import.meta.dirname, '..')

  /**
   * `main --scope` over a past PR's file list, against the repo's own
   * sources and specs (the hunks add nothing the reach needs).
   * @param {string[]} changed
   */
  function replay(changed) {
    const out = []
    /** @type {string[]} */
    const outputs = []
    const code = main(
      ['--scope', '--range', 'base..head', '--output', 'gh-out'],
      {},
      {
        git: (args) => {
          if (args[1] === '--name-only') return [changed.join('\n')]
          if (args[1] === '-U3') return ['']
          const result = spawnSync('git', args, {
            cwd: ROOT,
            encoding: 'utf8',
            maxBuffer: 64 * 1024 * 1024,
          })
          return [result.stdout]
        },
        loadFlaky: () => [],
        write: (text) => out.push(text),
        appendOutput: (_path, text) => outputs.push(text),
      },
    )
    expect(code).toBe(0)
    const fields = Object.fromEntries(
      outputs
        .join('')
        .trim()
        .split('\n')
        .map((line) => [
          line.slice(0, line.indexOf('=')),
          line.slice(line.indexOf('=') + 1),
        ]),
    )
    return { text: out.join(''), fields }
  }

  /**
   * Whether the scope runs a spec: the full suite, or its exact filter.
   * @param {Record<string, string>} fields
   * @param {string} spec
   */
  const runs = (fields, spec) =>
    fields.full === 'true' ||
    fields.specs.split(' ').includes(unitFilter(spec.slice('e2e/'.length)))

  it('#1450 (kit-a11y-findings): polka-master-section.spec.ts, through isTypingTarget.ts', () => {
    const { text, fields } = replay([
      'e2e/kit-next-fields.spec.ts',
      'e2e/kit-next-frame-topbar.spec.ts',
      'e2e/kit-next-rd-foundation-field-labels.spec.ts',
      'e2e/kit-next-settings-setup.spec.ts',
      'e2e/polka-a11y.spec.ts',
      'e2e/polka-select-keys.spec.ts',
      'src/editor/isTypingTarget.test.ts',
      'src/editor/isTypingTarget.ts',
      'uikit/src/cover/CoverText/CoverText.tsx',
      'uikit/src/frame/SavingWord/SavingWord.css',
      'uikit/src/settings/SetupSteps/SetupSteps.css',
      'uikit/src/ui/Field/Field.css',
      'uikit/src/ui/NumberField/NumberField.tsx',
      'uikit/src/ui/ViewToggle/ViewToggle.tsx',
    ])

    expect(runs(fields, 'e2e/polka-master-section.spec.ts')).toBe(true)
    expect(text).toMatch(
      /\n {2}e2e\/polka-master-section\.spec\.ts \([^)]*reach:src\/editor\/isTypingTarget\.ts/,
    )
  })

  it('#1452 (polka-folder-change-thumbs): polka-tray.spec.ts, the full suite for assetPool.ts', () => {
    const changed = [
      'e2e/polka-import-hidden-files.spec.ts',
      'src/editor/importPhotos.test.ts',
      'src/editor/importPhotos.ts',
      'src/editor/relink/autoDetect.test.ts',
      'src/editor/relink/autoDetect.ts',
      'src/editor/thumbCache.ts',
      'src/editor/thumbMissDecode.test.ts',
      'src/editor/thumbMissDecode.ts',
      'src/photo/assetPool.ts',
      'src/photo/assetSources.test.ts',
      'src/photo/assetSources.ts',
    ]
    const { text, fields } = replay(changed)

    expect(fields.full).toBe('true')
    expect(runs(fields, 'e2e/polka-tray.spec.ts')).toBe(true)
    expect(text).toMatch(
      /src\/photo\/assetPool\.ts reaches \d+ files \(over 200\)/,
    )

    // Under the cap, the reach of importPhotos.ts alone finds the spec.
    const sources = new Map()
    const e2eFiles = new Map()
    const ls = (/** @type {string[]} */ dirs) =>
      spawnSync('git', ['ls-files', '--', ...dirs], {
        cwd: ROOT,
        encoding: 'utf8',
      })
        .stdout.split('\n')
        .filter(Boolean)
    for (const path of ls(['src', 'uikit/src']).filter(isProduct)) {
      sources.set(path, readFileSync(join(ROOT, path), 'utf8'))
    }
    for (const path of ls(['e2e']).filter((p) => /\.(?:ts|mjs)$/.test(p))) {
      e2eFiles.set(path, readFileSync(join(ROOT, path), 'utf8'))
    }
    const narrow = scopeSpecs({
      changed: ['src/editor/importPhotos.ts'],
      signals: diffSignals(new Map()),
      e2eFiles,
      flaky: new Set(),
      sources,
    })
    expect(narrow.full).toBe(false)
    expect(
      narrow.selected.find((s) => s.path === 'e2e/polka-tray.spec.ts')?.ids,
    ).toEqual(['reach:src/editor/importPhotos.ts'])
  })
})
