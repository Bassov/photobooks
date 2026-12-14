import { afterEach, describe, expect, it } from 'vitest'
import { pageLabel } from '../../core/pages'
import type { Book, Frame, Spread } from '../../core/schema'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import { resetBookStore } from '../../editor/bookStore'
import { getProblemRevisionSnapshot } from '../../editor/relink/hatch'
import {
  patchRelinkStatus,
  replaceRelinkStatuses,
} from '../../editor/relink/statusStore'
import { planCells, type PlanCell, type PlanSpreadCell } from './planModel'

function photo(id: string, assetId?: string): Frame {
  return makeFrame(assetId === undefined ? { id } : { id, assetId })
}

function seed(spreads: Spread[], endpapers = true): void {
  const assets: Book['assets'] = {}
  for (const spread of spreads) {
    for (const frame of spread.frames) {
      if (frame.assetId !== undefined) assets[frame.assetId] = {}
    }
  }
  resetBookStore({
    book: makeBook({
      assets,
      gallery: Object.keys(assets),
      spreads,
      settings: { endpapers: { enabled: endpapers, same: true } },
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function spreadsOf(count: number): Spread[] {
  return Array.from({ length: count }, (_, i) =>
    makeSpread({ id: `s${String(i)}`, frames: [] }),
  )
}

function spreadCells(cells: readonly PlanCell[]): PlanSpreadCell[] {
  return cells.filter((cell) => cell.kind === 'spread')
}

function cellOf(id: string): PlanSpreadCell | undefined {
  return spreadCells(planCells(getProblemRevisionSnapshot())).find(
    (cell) => cell.spreadId === id,
  )
}

describe('planCells', () => {
  afterEach(() => {
    replaceRelinkStatuses(new Map())
    resetBookStore()
  })

  it('reads cover, front endpaper, spreads, back endpaper when endpapers are on', () => {
    seed(spreadsOf(3))
    const cells = planCells('')
    expect(cells.map((cell) => cell.key)).toEqual([
      'cover',
      'endpaper-front',
      's0',
      's1',
      's2',
      'endpaper-back',
    ])
    expect(cells.map((cell) => cell.label)).toEqual([
      'Cover',
      'Endpaper',
      '1',
      '2–3',
      '4',
      'Endpaper',
    ])
    expect(cells[1]).toMatchObject({ kind: 'endpaper', side: 'front' })
    expect(cells[5]).toMatchObject({ kind: 'endpaper', side: 'back' })
  })

  it('has no endpaper cells when endpapers are off', () => {
    seed(spreadsOf(2), false)
    expect(planCells('').map((cell) => cell.key)).toEqual(['cover', 's0', 's1'])
  })

  it('labels every spread by pageLabel with the book spread count', () => {
    seed(spreadsOf(11))
    const cells = spreadCells(planCells(''))
    expect(cells.map((cell) => cell.label)).toEqual(
      cells.map((_, i) => pageLabel(i, 11)),
    )
    expect(cells.map((cell) => cell.index)).toEqual(cells.map((_, i) => i))
    expect(cells.at(-1)?.label).toBe('20')
  })

  it('counts own photo frames with no photo as empty, not text frames or placed photos', () => {
    seed([
      makeSpread({
        id: 'a',
        frames: [
          photo('f0', 'p0'),
          photo('f1'),
          photo('f2'),
          makeFrame({ id: 't', kind: 'text' }),
        ],
      }),
      makeSpread({ id: 'b', frames: [photo('f3', 'p1')] }),
    ])
    expect(cellOf('a')?.empty).toBe(2)
    expect(cellOf('b')?.empty).toBe(0)
  })

  it('counts frames whose file is missing, not found or modified ones', () => {
    seed([
      makeSpread({
        id: 'a',
        frames: [photo('f0', 'gone'), photo('f1', 'here'), photo('f2')],
      }),
      makeSpread({ id: 'b', frames: [photo('f3', 'changed')] }),
    ])
    expect(cellOf('a')?.missing).toBe(0)
    patchRelinkStatus('gone', 'missing')
    patchRelinkStatus('here', 'ok')
    patchRelinkStatus('changed', 'modified')
    expect(cellOf('a')).toMatchObject({ missing: 1, empty: 1 })
    expect(cellOf('b')?.missing).toBe(0)
  })

  it('counts each frame that shows a missing file, also when two hold the same one', () => {
    seed([
      makeSpread({
        id: 'a',
        frames: [photo('f0', 'gone'), photo('f1', 'gone')],
      }),
    ])
    patchRelinkStatus('gone', 'missing')
    expect(cellOf('a')?.missing).toBe(2)
  })

  it('needs the problem revision: a stale revision does not count the file', () => {
    seed([makeSpread({ id: 'a', frames: [photo('f0', 'gone')] })])
    patchRelinkStatus('gone', 'missing')
    expect(spreadCells(planCells(''))[0]?.missing).toBe(0)
  })
})
