import { describe, expect, it } from 'vitest'
import type { Book, Frame, ParentSpread } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import type { PanelHeader } from '../../design/panelModel'
import { masterHeader, masterPanelOf } from './textPanel'

const text = (id: string, x: number): Frame =>
  makeFrame({
    id,
    kind: 'text',
    rect: { x, y: 20, width: 60, height: 14 },
    content: { type: 'static', text: 'Chapter one' },
  })

const master = (id: string, frames: Frame[]): ParentSpread => ({
  id,
  name: id,
  frames,
  guides: [],
})

const base = makeBook({ spreads: [makeSpread({ id: 's1', frames: [] })] })
const fold = base.settings.trim.widthMm

const book: Book = {
  ...base,
  parents: [
    master('pa', [text('left', 20), text('right', fold + 20)]),
    master('pb', [text('b1', 40)]),
  ],
}

const several = (frames: readonly Frame[]): PanelHeader => ({
  icon: 'frame',
  title: `${String(frames.length)} frames`,
  sub: 'several',
})

const pick = (spreadId: string, frameIds: string[]) => ({
  spreadId,
  frameIds,
})

describe('masterHeader', () => {
  it('a text: Text over its master and page, the fold on the right page', () => {
    expect(masterHeader('A', text('t', 20), fold)).toEqual({
      icon: 'text',
      title: 'Text',
      sub: 'Master A, left page',
    })
    expect(masterHeader('B', text('t', fold), fold).sub).toBe(
      'Master B, right page',
    )
    expect(masterHeader('B', text('t', fold - 0.1), fold).sub).toBe(
      'Master B, left page',
    )
  })

  it('a photo frame of an old book and an empty frame keep their words', () => {
    const rect = { x: 10, y: 10, width: 50, height: 40 }
    expect(
      masterHeader('A', makeFrame({ id: 'p', rect, assetId: 'a1' }), fold),
    ).toEqual({ icon: 'image', title: 'Photo', sub: 'Master A, left page' })
    expect(masterHeader('A', makeFrame({ id: 'e', rect }), fold)).toEqual({
      icon: 'frame',
      title: 'Empty frame',
      sub: 'Master A, left page',
    })
  })
})

describe('masterPanelOf', () => {
  it('leaves a book spread and an unknown id to Design', () => {
    expect(masterPanelOf(book, 's1', pick('s1', ['x']), several)).toBe(
      undefined,
    )
    expect(masterPanelOf(book, 'nope', null, several)).toBe(undefined)
  })

  it('nothing picked on the master: no panel (the master’s own stands)', () => {
    expect(masterPanelOf(book, 'pa', null, several)).toBeNull()
    // a pick on another spread is not the master's
    expect(masterPanelOf(book, 'pa', pick('pb', ['b1']), several)).toBeNull()
    expect(masterPanelOf(book, 'pa', pick('pa', ['gone']), several)).toBeNull()
  })

  it('one text picked: kind text with its letter and page', () => {
    expect(masterPanelOf(book, 'pa', pick('pa', ['right']), several)).toEqual({
      kind: 'text',
      header: { icon: 'text', title: 'Text', sub: 'Master A, right page' },
    })
    expect(
      masterPanelOf(book, 'pb', pick('pb', ['b1']), several)?.header.sub,
    ).toBe('Master B, left page')
  })

  it('one frame not a text picked: kind frame', () => {
    const framed: Book = {
      ...book,
      parents: [
        master('pa', [
          makeFrame({
            id: 'f',
            rect: { x: 10, y: 10, width: 50, height: 40 },
          }),
        ]),
      ],
    }
    expect(masterPanelOf(framed, 'pa', pick('pa', ['f']), several)).toEqual({
      kind: 'frame',
      header: {
        icon: 'frame',
        title: 'Empty frame',
        sub: 'Master A, left page',
      },
    })
  })

  it('several picked: several’s header over the picked frames', () => {
    expect(
      masterPanelOf(book, 'pa', pick('pa', ['left', 'right']), several),
    ).toEqual({
      kind: 'several',
      header: { icon: 'frame', title: '2 frames', sub: 'several' },
    })
  })
})
