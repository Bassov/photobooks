import { describe, expect, it } from 'vitest'
import { resolveSpread } from './geometry/resolveSpread'
import { applyBookOp, checkBookInvariants } from './index'
import { parentAsSpread } from './parentSpreads'
import type { Book, Frame, ParentSpread } from './schema'
import { parentPages } from './spreadParent'
import { makeBook, makeFrame, makeSpread } from './testing/fixtures'
import { resolveTextContent } from './text/resolveText'

/* A master's texts on its own page (Spec rd-prod-w4 §7 P32b): the live part `Spread` reads the first spread that
   takes the master, `Spread` when none does; `setTextLive` makes a master's text a template with no anchor. */

const text = (content: Frame['content']): Frame =>
  makeFrame({
    id: 'mt',
    kind: 'text',
    rect: { x: 20, y: 20, width: 60, height: 14 },
    content,
  })

const master = (id: string, frames: Frame[] = []): ParentSpread => ({
  id,
  name: id,
  frames,
  guides: [],
})

/** Five spreads: the first takes none, the second and later the default `a`, the fourth `b`; `c` is taken by none. */
function book(frames: Frame[] = []): Book {
  return makeBook({
    title: 'Trip',
    parents: [master('a', frames), master('b', frames), master('c', frames)],
    defaultParentId: 'a',
    spreads: Array.from({ length: 5 }, (_, i) =>
      makeSpread({
        id: `s${String(i)}`,
        ...(i === 0 ? { parentId: null } : i === 3 ? { parentId: 'b' } : {}),
      }),
    ),
  })
}

function parentOf(b: Book, id: string): ParentSpread {
  const found = b.parents?.find((p) => p.id === id)
  if (found === undefined) throw new Error(`no ${id}`)
  return found
}

describe('parentPages', () => {
  it('reads the pages of the first spread taking the master, by its own id or the default', () => {
    const b = book()
    expect(parentPages(b, 'a')).toBe('2–3')
    expect(parentPages(b, 'b')).toBe('6–7')
  })

  it('reads the single first page when it takes the master', () => {
    const b = book()
    const first: Book = {
      ...b,
      spreads: b.spreads.map((s, i) => (i === 0 ? { ...s, parentId: 'c' } : s)),
    }
    expect(parentPages(first, 'c')).toBe('1')
  })

  it('reads the part’s name for a master no spread takes', () => {
    expect(parentPages(book(), 'c')).toBe('Spread')
    expect(parentPages(book(), 'gone')).toBe('Spread')
  })

  it('reads a single last page as the pager does', () => {
    const b = book()
    const last: Book = {
      ...b,
      spreads: b.spreads.map((s, i) => (i === 4 ? { ...s, parentId: 'c' } : s)),
    }
    expect(parentPages(last, 'c')).toBe('8')
  })
})

describe('{spread} and {title} on a master’s own page', () => {
  const frame = text({ type: 'template', template: '{title} {spread}' })

  it('print the book’s title and the first taking spread’s pages', () => {
    const b = book([frame])
    const on = (id: string) =>
      resolveTextContent(b, parentAsSpread(parentOf(b, id)), frame).text
    expect(on('a')).toBe('Trip 2–3')
    expect(on('b')).toBe('Trip 6–7')
    expect(on('c')).toBe('Trip Spread')
  })

  it('paint so on the master’s page and the taking spread’s pages on a spread', () => {
    const b = book([frame])
    const words = (id: string) =>
      resolveSpread(b, id)?.items.find((i) => i.frameId === 'mt')?.text?.text
    expect(words('a')).toBe('Trip 2–3')
    expect(words('s2')).toBe('Trip 4–5')
    expect(words('s3')).toBe('Trip 6–7')
  })

  it('prints nothing for a spread neither in the book nor a master', () => {
    const stray = makeSpread({ id: 'elsewhere', frames: [frame] })
    expect(resolveTextContent(book([frame]), stray, frame).text).toBe('Trip ')
  })
})

describe('setTextLive on a master', () => {
  const at = { spreadId: 'a', frameId: 'mt' }

  it('makes the text the template with no anchor, in one step the invariants keep', () => {
    const b = book([text({ type: 'static', text: 'Chapter {spread}' })])
    const next = applyBookOp(b, { type: 'setTextLive', ...at, live: true })
    const got = parentOf(next, 'a').frames[0]
    expect(got?.content).toEqual({
      type: 'template',
      template: 'Chapter {spread}',
    })
    expect(got?.anchorFrameId).toBeUndefined()
    expect(parentOf(next, 'b')).toBe(parentOf(b, 'b'))
    expect(checkBookInvariants(next)).toEqual({ ok: true })
  })

  it('makes an empty text an empty template', () => {
    const b = book([text(undefined)])
    const next = applyBookOp(b, { type: 'setTextLive', ...at, live: true })
    expect(parentOf(next, 'a').frames[0]?.content).toEqual({
      type: 'template',
      template: '',
    })
  })

  it('off stores the words the master’s page paints', () => {
    const b = book([text({ type: 'template', template: '{title} {spread}' })])
    const next = applyBookOp(b, { type: 'setTextLive', ...at, live: false })
    expect(parentOf(next, 'a').frames[0]?.content).toEqual({
      type: 'static',
      text: 'Trip 2–3',
    })
  })

  it('leaves the book as it is when the text is so already, is no text, or is not there', () => {
    const live = book([text({ type: 'template', template: '{title}' })])
    expect(applyBookOp(live, { type: 'setTextLive', ...at, live: true })).toBe(
      live,
    )
    const still = book([text({ type: 'static', text: 'x' })])
    expect(
      applyBookOp(still, { type: 'setTextLive', ...at, live: false }),
    ).toBe(still)
    const photo = book([makeFrame({ id: 'mt' })])
    expect(applyBookOp(photo, { type: 'setTextLive', ...at, live: true })).toBe(
      photo,
    )
    const none = book()
    expect(applyBookOp(none, { type: 'setTextLive', ...at, live: true })).toBe(
      none,
    )
  })
})
