import { describe, expect, it } from 'vitest'
import type { Frame, ResolvedItem } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { partChar } from '../../../kitDesign'
import {
  bookText,
  caretOf,
  fieldText,
  frameOnSpread,
  overMark,
  PART_TAGS,
  partValues,
  takesCaret,
  textFrameOf,
  textsOnSpread,
  titlesAfter,
  titlesIn,
  titleTags,
  type Put,
  type TitleTag,
} from './textModel'

const T = partChar('Title')
const D = partChar('Date')
const C = partChar('Caption')
const S = partChar('Spread')

const text = (id: string, extra: Record<string, unknown> = {}) =>
  makeFrame({
    id,
    kind: 'text',
    rect: { x: 10, y: 20, width: 60, height: 14 },
    content: { type: 'static', text: 'Hi' },
    ...extra,
  })

const book = makeBook({
  spreads: [
    makeSpread({
      id: 's1',
      frames: [
        text('t'),
        text('live', {
          content: { type: 'template', template: '{caption}. {date} {x}' },
          styleId: 'title',
        }),
        text('locked', { locked: true }),
        makeFrame({ id: 'p', rect: { x: 0, y: 0, width: 10, height: 10 } }),
      ],
    }),
  ],
})
function need<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('missing')
  return v
}

const spread = need(book.spreads[0])

describe('textModel', () => {
  it('a template’s tags become part characters in the field and back; a static text stays as it is', () => {
    expect(fieldText(undefined)).toBe('')
    expect(fieldText({ type: 'static', text: '{date} x' })).toBe('{date} x')
    expect(
      fieldText({
        type: 'template',
        template: '{date}{bookTitle}{caption}{camera}{spread} {other}',
      }),
    ).toBe(`${D}${partChar('Title')}${C}${partChar('Camera')}${S} {other}`)
    expect(bookText(`${C}. ${D} at ${S}`)).toBe('{caption}. {date} at {spread}')
    expect(bookText('plain')).toBe('plain')
    // M347: `Title` puts in the book's title; M349: the old editor's `{title}` is a `Title` chip too, and each chip
    // goes back as the tag it is given
    expect(bookText(T)).toBe('{bookTitle}')
    const old = fieldText({ type: 'template', template: '{title} x' })
    expect(old).toBe(`${T} x`)
    expect(bookText(old, ['{title}'])).toBe('{title} x')
    expect(bookText(`${T}${T}${T}`, ['{title}', '{bookTitle}'])).toBe(
      '{title}{bookTitle}{bookTitle}',
    )
    expect(Object.values(PART_TAGS)).toEqual([
      '{date}',
      '{bookTitle}',
      '{caption}',
      '{camera}',
      '{spread}',
    ])
  })

  it('both `{title}` and `{bookTitle}` are `Title` chips, each written back as its own tag through an edit (M349)', () => {
    const tpl = (template: string) => ({ type: 'template', template }) as const
    const both = tpl('Sea {title} and {bookTitle}')
    expect(titleTags(both)).toEqual(['{title}', '{bookTitle}'])
    expect(titleTags({ type: 'static', text: '{title}' })).toEqual([])
    expect(titleTags(undefined)).toEqual([])
    const after = (
      before: Frame['content'],
      field: string,
      kept: readonly TitleTag[] = [],
      put?: Put,
    ) => {
      const t = titlesAfter(before, field, kept, put)
      return { text: bookText(field, t.tags), kept: t.kept }
    }
    // typing before, between and after the chips: each keeps its tag
    expect(after(both, `Sea ${T}! and ${T}?`).text).toBe(
      'Sea {title}! and {bookTitle}?',
    )
    expect(after(both, `A Sea ${T} and ${T}`).text).toBe(
      'A Sea {title} and {bookTitle}',
    )
    // a chip taken out is kept; the edit bringing a chip back gives it that tag (cut then paste, the browser's undo)
    const old = tpl('Sea {title}')
    const cut = after(old, 'Sea ')
    expect(cut).toEqual({ text: 'Sea ', kept: ['{title}'] })
    expect(after(tpl('Sea '), `Sea ${T}`, cut.kept)).toEqual({
      text: 'Sea {title}',
      kept: [],
    })
    // the tags the edit puts in come first (a paste's own, `Insert`'s `{bookTitle}`); with none, `{bookTitle}`
    const put = (titles: readonly TitleTag[], from: number): Put => ({
      titles,
      from,
      to: from + 1,
    })
    expect(
      after(old, `Sea ${T}${T}`, ['{title}'], put(['{bookTitle}'], 5)),
    ).toEqual({ text: 'Sea {title}{bookTitle}', kept: ['{title}'] })
    expect(after(old, `${T}Sea ${T}`, [], put(['{title}'], 0)).text).toBe(
      '{title}Sea {title}',
    )
    expect(after(old, `Sea ${T} ${T}`).text).toBe('Sea {title} {bookTitle}')
    // a chip put in over the same chip picked is the one put in, the one picked is kept
    expect(after(old, `Sea ${T}`, [], put(['{bookTitle}'], 4))).toEqual({
      text: 'Sea {bookTitle}',
      kept: ['{title}'],
    })
    expect(after(old, `Sea ${T}`, [], put([], 4)).text).toBe('Sea {title}')
    // a pick typed over: a chip in it put back takes its tag again
    expect(after(both, `Sea ${T}`).text).toBe('Sea {title}')
    expect(after(both, `Sea ${T} or ${T}`, ['{bookTitle}']).kept).toEqual([
      '{bookTitle}',
    ])
    // from a static text, or nothing: Polka's own
    expect(after({ type: 'static', text: 'Hi' }, `Hi${T}`).text).toBe(
      'Hi{bookTitle}',
    )
    expect(after(undefined, T).text).toBe('{bookTitle}')
    // the head and tail are the longest the edit left alone, never overlapping
    expect(after(tpl('{title}ab'), `x${T}ab`).text).toBe('x{title}ab')
    expect(after(tpl('a{title}'), `${T}a${T}`, ['{bookTitle}']).text).toBe(
      '{bookTitle}a{title}',
    )
    expect(after(tpl('{title}a{bookTitle}'), `${T}b${T}`).text).toBe(
      '{title}b{bookTitle}',
    )
    expect(after(tpl('{title}{bookTitle}'), T)).toEqual({
      text: '{title}',
      kept: ['{bookTitle}'],
    })
    expect(after(tpl('{bookTitle}a{title}'), `${T}b`)).toEqual({
      text: '{bookTitle}b',
      kept: ['{title}'],
    })
    expect(titlesIn(`a${T}b${T}${D}`)).toBe(2)
  })

  it('one edit taking out several `Title` chips of both kinds and its undo bring each tag back in its place (M355)', () => {
    const tpl = (template: string) => ({ type: 'template', template }) as const
    const undone = (template: string, field: string) => {
      const before = tpl(template)
      const cut = titlesAfter(before, field, [])
      const back = titlesAfter(
        tpl(bookText(field, cut.tags)),
        fieldText(before),
        cut.kept,
      )
      return { text: bookText(fieldText(before), back.tags), kept: back.kept }
    }
    // two chips: Ctrl A + Delete, the chips picked with Shift ←
    expect(undone('Sea {title}{spread}{bookTitle}', '')).toEqual({
      text: 'Sea {title}{spread}{bookTitle}',
      kept: [],
    })
    expect(undone('Sea {title}{spread}{bookTitle}', 'Sea ')).toEqual({
      text: 'Sea {title}{spread}{bookTitle}',
      kept: [],
    })
    // three chips of mixed kinds, the edit inside the words
    expect(
      undone('{bookTitle} a {title} b {bookTitle} c {title}', `${T} c ${T}`)
        .text,
    ).toBe('{bookTitle} a {title} b {bookTitle} c {title}')
    expect(undone('A{title}{bookTitle}{title}!', 'A!')).toEqual({
      text: 'A{title}{bookTitle}{title}!',
      kept: [],
    })
    // chips kept from an earlier edit stay behind the ones this undo brings back
    const first = titlesAfter(tpl('x{bookTitle}'), 'x', [])
    const second = titlesAfter(
      tpl('{title}{spread}{bookTitle}x'),
      'x',
      first.kept,
    )
    expect(second.kept).toEqual(['{bookTitle}', '{title}', '{bookTitle}'])
    const back = titlesAfter(tpl('x'), `${T}${S}${T}x`, second.kept)
    expect(bookText(`${T}${S}${T}x`, back.tags)).toBe(
      '{title}{spread}{bookTitle}x',
    )
    expect(back.kept).toEqual(['{bookTitle}'])
    // fewer kept than chips brought in: the rest are the book's title
    expect(
      bookText(`${T}${T}`, titlesAfter(tpl(''), `${T}${T}`, ['{title}']).tags),
    ).toBe('{title}{bookTitle}')
  })

  it('the old `{title}` chip says what `{title}` resolves to; with `{bookTitle}` beside it, the book’s title', () => {
    const named = makeBook({
      title: 'My book',
      assets: { a: { meta: { title: 'Sunset' } } },
      gallery: ['a'],
      spreads: [
        makeSpread({
          id: 's',
          frames: [
            makeFrame({ id: 'p', assetId: 'a' }),
            text('o', {
              content: { type: 'template', template: 'Sea {title}' },
              anchorFrameId: 'p',
            }),
            text('m', {
              content: { type: 'template', template: '{title} {bookTitle}' },
              anchorFrameId: 'p',
            }),
            text('n', {
              content: { type: 'template', template: 'Sea' },
              anchorFrameId: 'p',
            }),
          ],
        }),
      ],
    })
    const s = need(named.spreads[0])
    const of = (id: string) =>
      partValues(named, s, need(s.frames.find((f) => f.id === id)))
    expect(of('o').Title).toBe('Sunset')
    // only the `Title` part reads the old tag
    expect(of('o').Caption).toBe('')
    expect(of('m').Title).toBe('My book')
    expect(of('n').Title).toBe('My book')
  })

  it('a live frame’s parts say what the engine resolves for each tag alone; a static frame has none', () => {
    const live = need(spread.frames.find((f) => f.id === 'live'))
    const plain = need(spread.frames.find((f) => f.id === 't'))
    const values = partValues(book, spread, live)
    expect(Object.keys(values)).toEqual([
      'Date',
      'Title',
      'Caption',
      'Camera',
      'Spread',
    ])
    expect(values.Title).toBe(book.title ?? '')
    expect(partValues(book, spread, plain)).toEqual({})
  })

  it('finds the text frame typed in; another kind, another spread or none is null', () => {
    expect(textFrameOf(book, 's1', 't')?.frame.id).toBe('t')
    expect(textFrameOf(book, 's1', 't')?.spread.id).toBe('s1')
    expect(textFrameOf(book, 's1', 'p')).toBeNull()
    expect(textFrameOf(book, 's1', 'nope')).toBeNull()
    expect(textFrameOf(book, 's9', 't')).toBeNull()
  })

  it('a text frame takes the caret unless locked; a photo frame never', () => {
    const frames = spread.frames
    const by = (id: string) => frames.find((f) => f.id === id)
    expect(takesCaret(by('t'))).toBe(true)
    expect(takesCaret(by('locked'))).toBe(false)
    expect(takesCaret(by('p'))).toBe(false)
    expect(takesCaret(undefined)).toBe(false)
  })

  it('the caret is the selection’s moving end, the pick began at the other', () => {
    expect(
      caretOf({
        selectionStart: 2,
        selectionEnd: 5,
        selectionDirection: 'forward',
      }),
    ).toEqual({ at: 5, from: 2 })
    expect(
      caretOf({
        selectionStart: 2,
        selectionEnd: 5,
        selectionDirection: 'backward',
      }),
    ).toEqual({ at: 2, from: 5 })
    expect(
      caretOf({ selectionStart: 3, selectionEnd: 3, selectionDirection: null }),
    ).toEqual({ at: 3, from: 3 })
  })

  it('lists the spread’s own text frames by the engine’s boxes and turns, the book’s words', () => {
    const item = (frameId: string, extra: Partial<ResolvedItem> = {}) =>
      ({
        frameId,
        rectMm: { x: 56, y: 21, width: 112, height: 42 },
        rotation: 0,
        ...extra,
      }) as ResolvedItem
    const items = [
      item('t', { rotation: 8 }),
      item('live'),
      item('p'),
      item('gone'),
      item('t', { parent: true }),
    ]
    const out = textsOnSpread(book, 's1', {
      items,
      spreadWidthMm: 560,
      spreadHeightMm: 210,
    })
    expect(out.map((t) => t.id)).toEqual(['t', 'live'])
    expect(out[0]).toEqual({
      id: 't',
      box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
      angle: 8,
      text: 'Hi',
      values: {},
      textStyle: 'caption',
    })
    expect(out[1]?.text).toBe(`${C}. ${D} {x}`)
    expect(out[1]?.textStyle).toBe('title')
    expect(
      textsOnSpread(book, 's9', {
        items,
        spreadWidthMm: 560,
        spreadHeightMm: 210,
      }),
    ).toEqual([])
  })

  it('a spread’s copy of a master text is typed in like its own text; a master’s item it only inherits is not (M337)', () => {
    const copied = makeBook({
      spreads: [
        makeSpread({
          id: 's2',
          frames: [text('own')],
          parentOverrides: {
            frames: [
              { ...text('copy'), overridesId: 'm-title' },
              {
                ...makeFrame({
                  id: 'copy-photo',
                  rect: { x: 0, y: 0, width: 10, height: 10 },
                }),
                overridesId: 'm-photo',
              },
            ],
          },
        }),
      ],
    })
    const s2 = need(copied.spreads[0])
    expect(frameOnSpread(s2, 'own')?.id).toBe('own')
    expect(frameOnSpread(s2, 'copy')?.id).toBe('copy')
    expect(frameOnSpread(s2, 'm-title')).toBeUndefined()
    expect(frameOnSpread(spread, 'copy')).toBeUndefined()
    expect(textFrameOf(copied, 's2', 'copy')?.frame.id).toBe('copy')
    expect(textFrameOf(copied, 's2', 'copy-photo')).toBeNull()

    const item = (frameId: string, extra: Partial<ResolvedItem> = {}) =>
      ({
        frameId,
        rectMm: { x: 56, y: 21, width: 112, height: 42 },
        rotation: 0,
        ...extra,
      }) as ResolvedItem
    const out = textsOnSpread(copied, 's2', {
      items: [
        item('m-title', { parent: true }),
        item('copy', { parent: true, override: true }),
        item('copy-photo', { parent: true, override: true }),
        item('own'),
      ],
      spreadWidthMm: 560,
      spreadHeightMm: 210,
    })
    expect(out.map((t) => t.id)).toEqual(['copy', 'own'])
    expect(out[0]?.text).toBe('Hi')
  })

  it('the + stands clear of the corner handle when the frame shows the line set, else in its corner', () => {
    const box = { x: 0, y: 0, w: 0.2, h: 0.2 }
    expect(overMark(box, { width: 1000, height: 400 })).toBe('handle')
    expect(overMark(box, { width: 100, height: 40 })).not.toBe('handle')
  })
})
