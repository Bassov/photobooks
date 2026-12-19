import { describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  frameHeader,
  frameSub,
  panelOf,
  severalHeader,
  spreadHeader,
} from './panelModel'

const photo = makeFrame({
  id: 'photo',
  assetId: 'a',
  rect: { x: 10, y: 0, width: 100, height: 100 },
})
const empty = makeFrame({
  id: 'empty',
  rect: { x: 280, y: 0, width: 100, height: 100 },
})
const text = makeFrame({
  id: 'text',
  kind: 'text',
  rect: { x: 300, y: 120, width: 100, height: 20 },
})
const locked = makeFrame({
  id: 'locked',
  locked: true,
  rect: { x: 279, y: 0, width: 100, height: 100 },
})

const book = makeBook({
  settings: { trim: { widthMm: 280, heightMm: 210 } },
  assets: { a: {} },
  gallery: ['a'],
  spreads: [
    makeSpread({ id: 's0' }),
    makeSpread({ id: 's1', frames: [photo, empty, text, locked] }),
    makeSpread({ id: 's2', frames: [photo] }),
  ],
})

describe('frameSub', () => {
  it("names the frame's page by its left edge against the fold", () => {
    expect(frameSub('2–3', photo, 280)).toBe('Page 2')
    expect(frameSub('2–3', empty, 280)).toBe('Page 3')
    expect(frameSub('2–3', locked, 280)).toBe('Page 2, locked')
  })

  it('a single page reads its own number on either side', () => {
    expect(frameSub('1', photo, 280)).toBe('Page 1')
    expect(frameSub('1', empty, 280)).toBe('Page 1')
  })
})

describe('frameHeader', () => {
  it('a photo, an empty frame, a text frame', () => {
    expect(frameHeader('2–3', photo, 280)).toEqual({
      icon: 'image',
      title: 'Photo',
      sub: 'Page 2',
    })
    expect(frameHeader('2–3', empty, 280)).toEqual({
      icon: 'frame',
      title: 'Empty frame',
      sub: 'Page 3',
    })
    expect(frameHeader('2–3', text, 280)).toEqual({
      icon: 'text',
      title: 'Text',
      sub: 'Page 3',
    })
  })
})

describe('severalHeader', () => {
  it('counts the frames and names what they are, photos first', () => {
    expect(severalHeader([photo, empty, text, locked])).toEqual({
      icon: 'multi',
      title: '4 frames',
      sub: '1 photo, 2 empty, 1 text',
    })
    expect(severalHeader([photo, { ...photo, id: 'p2' }])).toEqual({
      icon: 'multi',
      title: '2 frames',
      sub: '2 photos',
    })
    expect(severalHeader([text]).title).toBe('1 frame')
    expect(severalHeader([text, empty]).sub).toBe('1 empty, 1 text')
  })
})

describe('spreadHeader', () => {
  it('the pages, then the empty frames when there are any', () => {
    expect(spreadHeader('2–3', [photo, text])).toEqual({
      icon: 'spread',
      title: 'Spread',
      sub: 'Pages 2–3',
    })
    expect(spreadHeader('2–3', [photo, empty]).sub).toBe(
      'Pages 2–3, 1 empty frame',
    )
    expect(spreadHeader('2–3', [empty, locked]).sub).toBe(
      'Pages 2–3, 2 empty frames',
    )
  })
})

describe('panelOf', () => {
  it('nothing picked: the spread with its pages', () => {
    expect(panelOf(book, 's1', null, null)).toEqual({
      kind: 'spread',
      header: {
        icon: 'spread',
        title: 'Spread',
        sub: 'Pages 2–3, 2 empty frames',
      },
    })
    expect(panelOf(book, 's2', null, null)?.header.sub).toBe('Pages 4')
  })

  it('the picked frame: a photo or empty frame panel, or the text panel', () => {
    expect(panelOf(book, 's1', 'photo', null)).toEqual({
      kind: 'frame',
      header: { icon: 'image', title: 'Photo', sub: 'Page 2' },
    })
    expect(panelOf(book, 's1', 'locked', null)?.header).toEqual({
      icon: 'frame',
      title: 'Empty frame',
      sub: 'Page 2, locked',
    })
    expect(panelOf(book, 's1', 'text', null)?.kind).toBe('text')
  })

  it('a master on the table: its picked frame’s panel, none with nothing picked (rd-prod-w4 P32b)', () => {
    const masters = {
      ...book,
      parents: [{ id: 'pa', name: 'Master A', frames: [text], guides: [] }],
    }
    expect(
      panelOf(masters, 'pa', 'photo', { spreadId: 'pa', frameIds: ['text'] }),
    ).toEqual({
      kind: 'text',
      header: { icon: 'text', title: 'Text', sub: 'Master A, right page' },
    })
    expect(panelOf(masters, 'pa', 'photo', null)).toBeNull()
  })

  it('several picked on the spread win over the view pick', () => {
    const selection = { spreadId: 's1', frameIds: ['photo', 'text'] }
    expect(panelOf(book, 's1', 'empty', selection)).toEqual({
      kind: 'several',
      header: { icon: 'multi', title: '2 frames', sub: '1 photo, 1 text' },
    })
  })

  it('a selection of one picks that frame; one on another spread is not this panel', () => {
    expect(
      panelOf(book, 's1', null, { spreadId: 's1', frameIds: ['empty'] })?.header
        .title,
    ).toBe('Empty frame')
    expect(
      panelOf(book, 's1', null, {
        spreadId: 's2',
        frameIds: ['photo', 'x'],
      })?.kind,
    ).toBe('spread')
    expect(
      panelOf(book, 's1', null, { spreadId: 's2', frameIds: ['photo'] })?.kind,
    ).toBe('spread')
  })

  it("a picked copy of a master's item: the changed panel, by the view's pick or a selection of one (M327)", () => {
    const copy = { ...text, id: 'copy', overridesId: 'head' }
    const changed = makeBook({
      ...book,
      spreads: book.spreads.map((s) =>
        s.id === 's1' ? { ...s, parentOverrides: { frames: [copy] } } : s,
      ),
    })
    const panel = {
      kind: 'changed',
      header: { icon: 'text', title: 'Text', sub: 'Page 3' },
    }
    expect(panelOf(changed, 's1', 'copy', null)).toEqual(panel)
    expect(
      panelOf(changed, 's1', null, { spreadId: 's1', frameIds: ['copy'] }),
    ).toEqual(panel)
    expect(
      panelOf(changed, 's1', null, {
        spreadId: 's1',
        frameIds: ['copy', 'photo'],
      })?.kind,
    ).not.toBe('changed')
    expect(panelOf(changed, 's1', 'photo', null)?.kind).toBe('frame')
    expect(panelOf(changed, 's2', 'copy', null)?.kind).toBe('spread')
  })

  it('a picked frame the spread lacks falls back to the spread', () => {
    expect(panelOf(book, 's1', 'gone', null)?.kind).toBe('spread')
  })

  it('a spread the book does not have: no panel', () => {
    expect(panelOf(book, 'gone', null, null)).toBeNull()
    expect(panelOf(makeBook({ spreads: [] }), 's1', null, null)).toBeNull()
  })
})
