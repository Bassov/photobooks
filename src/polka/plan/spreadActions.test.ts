import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, Spread } from '../../core/schema'
import { placementCountByAsset } from '../../core/selectors/placements'
import { applyTemplate } from '../../core/templates/apply'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  resetBookStore,
} from '../../editor/bookStore'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { SPREAD_DELETED, spreadActions } from './spreadActions'

/** A spread `s<i>` with one frame per asset id (no template: the engine does not lay it out again). */
const spread = (i: number, assets: readonly string[] = []): Spread =>
  makeSpread({
    id: `s${String(i)}`,
    frames: assets.map((assetId, f) =>
      makeFrame({
        id: `f${String(i)}-${String(f)}`,
        assetId,
        rect: { x: 10 + f * 60, y: 10, width: 50, height: 50 },
      }),
    ),
  })

function seedSpreads(spreads: Spread[]): void {
  resetBookStore({
    book: makeBook({ spreads }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function seed(count: number): void {
  seedSpreads(Array.from({ length: count }, (_, i) => spread(i)))
}

const ids = () => [...getSpreadIdsSnapshot()]
const book = (): Book => getBookStoreSnapshot().book
const toasts = () =>
  editorToasts.visible.map((t) => ({ text: t.text, act: t.action?.label }))
const said = () => editorToasts.visible.map((t) => t.text)

describe('spreadActions', () => {
  beforeEach(() => {
    seed(4)
  })
  afterEach(() => {
    clearToasts()
    resetBookStore()
  })

  it('Add spread after: a new spread right after the cell', () => {
    spreadActions.onAdd(1)
    const after = ids()
    expect(after).toHaveLength(5)
    expect(after.slice(0, 2)).toEqual(['s0', 's1'])
    expect(after.slice(3)).toEqual(['s2', 's3'])
    expect(after[2]).not.toMatch(/^s[0-3]$/)
  })

  it('Add spread after the last page: a new last page, the old one a pair with its photos', () => {
    seedSpreads([spread(0), spread(1), spread(2, ['a', 'b'])])
    spreadActions.onAdd(2)
    const after = ids()
    expect(after).toHaveLength(4)
    expect(after.slice(0, 3)).toEqual(['s0', 's1', 's2'])
    const old = book().spreads[2]
    expect(old?.frames.map((f) => f.assetId)).toEqual(['a', 'b'])
  })

  it('Duplicate: the copy right after its spread; an unknown index does nothing', () => {
    spreadActions.onDuplicate(2)
    const after = ids()
    expect(after).toHaveLength(5)
    expect(after.slice(0, 3)).toEqual(['s0', 's1', 's2'])
    expect(after[4]).toBe('s3')
    spreadActions.onDuplicate(9)
    expect(ids()).toHaveLength(5)
  })

  it('Delete: the spread goes, the toast says its pages with Undo, which puts it back in place', () => {
    spreadActions.onDelete(1)
    expect(ids()).toEqual(['s0', 's2', 's3'])
    expect(toasts()).toEqual([{ text: 'Spread deleted.', act: 'Undo' }])
    editorToasts.visible[0]?.action?.onAction?.()
    expect(ids()).toEqual(['s0', 's1', 's2', 's3'])
  })

  it('Delete of a pair counts its photos back in the tray, each once, not one still placed elsewhere', () => {
    seedSpreads([spread(0), spread(1, ['a', 'b', 'b']), spread(2), spread(3)])
    spreadActions.onDelete(1)
    expect(said()).toEqual([
      'Spread deleted. Its 2 photos are back in the tray.',
    ])
    seedSpreads([spread(0, ['a']), spread(1, ['a', 'b']), spread(2), spread(3)])
    spreadActions.onDelete(1)
    expect(said()).toEqual(['Spread deleted. Its photo is back in the tray.'])
  })

  it('Delete of a single page whose neighbour keeps its photos says Page', () => {
    spreadActions.onDelete(0)
    expect(toasts()).toEqual([{ text: 'Page deleted.', act: 'Undo' }])
    seedSpreads([spread(0, ['a']), spread(1, ['b', 'c']), spread(2)])
    spreadActions.onDelete(0)
    expect(said()).toEqual(['Page deleted. Its photo is back in the tray.'])
    seedSpreads([spread(0), spread(1), spread(2, ['a', 'b', 'c'])])
    spreadActions.onDelete(2)
    expect(said()).toEqual(['Page deleted. Its 3 photos are back in the tray.'])
  })

  it.each([
    // page 1 with its own photo: it and the neighbour's lost one
    [0, ['x'], 2, 'Page deleted. Pages 2–3 are page 1 now. 2 photos are'],
    [3, [], 1, 'Page deleted. Pages 4–5 are page 4 now. 1 photo is'],
  ])(
    'Delete of a single end whose neighbour, laid out again as one page, lost photos names it (at %i)',
    (end, own, back, words) => {
      const neighbour = end === 0 ? 's1' : 's2'
      const plain = applyTemplate(
        makeBook({
          spreads: [0, 1, 2, 3].map((i) => spread(i, i === end ? own : [])),
        }),
        neighbour,
        'one-per-page',
      )
      // a photo in each of the pair's frames
      const spreads = plain.spreads.map((s) =>
        s.id === neighbour
          ? {
              ...s,
              frames: s.frames.map((f, i) => ({
                ...f,
                assetId: `p${String(i)}`,
              })),
            }
          : s,
      )
      // every placed photo is the book's (Undo empties a photo the book does not hold)
      const held = [
        ...new Set(
          spreads.flatMap((s) =>
            s.frames
              .map((f) => f.assetId)
              .filter((id): id is string => id !== undefined),
          ),
        ),
      ]
      const laid: Book = {
        ...plain,
        assets: Object.fromEntries(held.map((id) => [id, {}])),
        gallery: held,
        spreads,
      }
      resetBookStore({
        book: laid,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      const before = book()
      spreadActions.onDelete(end)
      // one-per-page: two frames on the pair, one on the page
      expect(
        placementCountByAsset(before).size - placementCountByAsset(book()).size,
      ).toBe(back)
      expect(said()).toEqual([`${words} back in the tray.`])
      editorToasts.visible[0]?.action?.onAction?.()
      expect(book()).toEqual(before)
    },
  )

  it('an empty frame of the neighbour is no photo back in the tray', () => {
    const withEmpty: Spread = {
      ...spread(1, ['b']),
      frames: [
        ...spread(1, ['b']).frames,
        makeFrame({
          id: 'f1-empty',
          rect: { x: 200, y: 10, width: 50, height: 50 },
        }),
      ],
    }
    seedSpreads([spread(0, ['a']), withEmpty, spread(2), spread(3)])
    spreadActions.onDelete(0)
    expect(said()).toEqual(['Page deleted. Its photo is back in the tray.'])
  })

  it('a book of two pages: deleting page 1 leaves the last page as it was', () => {
    seedSpreads([spread(0, ['a']), spread(1, ['b'])])
    spreadActions.onDelete(0)
    expect(ids()).toEqual(['s1'])
    expect(said()).toEqual(['Page deleted. Its photo is back in the tray.'])
  })

  it('the engine keeps the last spread: Delete there and out of range do nothing, no toast', () => {
    seed(1)
    spreadActions.onDelete(0)
    expect(ids()).toEqual(['s0'])
    seed(3)
    spreadActions.onDelete(5)
    expect(ids()).toHaveLength(3)
    expect(toasts()).toEqual([])
  })

  it('one delete toast at a time', () => {
    spreadActions.onDelete(3)
    spreadActions.onDelete(2)
    expect(said()).toEqual(['Page deleted.'])
    expect(SPREAD_DELETED).toBe('spread-deleted')
  })

  it('Shuffle does nothing yet; Alt arrows move', () => {
    seed(5)
    spreadActions.onShuffle(1)
    expect(ids()).toEqual(['s0', 's1', 's2', 's3', 's4'])
    expect(spreadActions.onMove?.(1, 1)).toBe('Pages 2–3 moved after 4–5')
  })
})
