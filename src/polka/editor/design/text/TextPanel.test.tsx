import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Frame } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  redoBook,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import {
  resetFrameSelection,
  setFrameSelection,
} from '../../../../editor/frameSelection'
import { partChar, setHidden } from '../../../kitDesign'
import { closeMaster, openMaster } from '../../masters/state/edit'
import { Text } from '../panel/slots/Text'
import { open, pickFrame, resetView } from '../../state/view'
import { stopTyping, typeIn } from '../state/typing'
import { TypingField } from './TypingField'

// Spec rd-prod-w3 §10 P27d: the Text section over the book. Style, Align one step each; a stay in the field, a part
// put in, a `From photo` pick one step each; `From photo` off with the kit's reason when the spread has no photo frame.

const text = (more: Partial<Frame> = {}) =>
  makeFrame({
    id: 't',
    kind: 'text',
    z: 2,
    rect: { x: 10, y: 150, width: 80, height: 20 },
    content: { type: 'static', text: 'Hi' },
    ...more,
  })

function seed(frames: Frame[]) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 200, heightMm: 200 } },
      assets: { a: { meta: { caption: 'Sea' } }, b: {} },
      gallery: ['a', 'b'],
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
    pickFrame('t')
  })
}

const photos = () => [
  makeFrame({
    id: 'p1',
    assetId: 'a',
    rect: { x: 10, y: 10, width: 80, height: 80 },
  }),
  makeFrame({
    id: 'p2',
    assetId: 'b',
    z: 1,
    rect: { x: 210, y: 10, width: 80, height: 80 },
  }),
]

const frame = () => {
  const f = getBookStoreSnapshot().book.spreads[1]?.frames.find(
    (x) => x.id === 't',
  )
  if (f === undefined) throw new Error('no text frame')
  return f
}
const field = () => screen.getByRole('textbox', { name: 'Text' })
function need<T>(x: T | null | undefined, what: string): T {
  if (x == null) throw new Error(`no ${what}`)
  return x
}
const steps = () => getHistorySnapshot().undoLabel

function typeInField(value: string) {
  const el = field()
  el.textContent = value
  fireEvent.input(el)
}

beforeEach(() => {
  seed([...photos(), text()])
})

afterEach(() => {
  cleanup()
  act(() => {
    stopTyping()
    resetView()
    setHidden('t', 0)
  })
})

describe('Text slot', () => {
  it('draws the section for a picked text frame: its style, align and words', () => {
    render(<Text />)
    expect(screen.getByRole('heading', { name: 'Text' })).toBeTruthy()
    expect(
      screen
        .getByRole('radio', { name: 'Caption' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(
      screen
        .getByRole('radio', { name: 'Align left' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(field().textContent).toBe('Hi')
    // the focus wrapper takes no box of its own: the section lays out as the kit's
    const wrap = screen
      .getByRole('heading', { name: 'Text' })
      .closest('section')?.parentElement
    expect(wrap?.style.display).toBe('contents')
    // no live part: no `From photo`, no warning
    expect(screen.queryByText('From photo')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('draws nothing for a photo frame or with nothing picked', () => {
    act(() => {
      pickFrame('p1')
    })
    expect(render(<Text />).container.innerHTML).toBe('')
    cleanup()
    act(() => {
      pickFrame(null)
    })
    expect(render(<Text />).container.innerHTML).toBe('')
  })

  it('reads a frame with no style, align or words as caption, left and empty', () => {
    seed([...photos(), makeFrame({ id: 't', kind: 'text', z: 2 })])
    render(<Text />)
    expect(
      screen
        .getByRole('radio', { name: 'Caption' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(
      screen
        .getByRole('radio', { name: 'Align left' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(field().textContent).toBe('')
  })
})

describe('Style and Align', () => {
  it('sets the style, one step', () => {
    render(<Text />)
    fireEvent.click(screen.getByRole('radio', { name: 'Body' }))
    expect(frame().styleId).toBe('body')
    act(() => {
      undoBook()
    })
    expect(frame().styleId).toBeUndefined()
    expect(steps()).toBeNull()
  })

  it('sets the align, one step', () => {
    render(<Text />)
    fireEvent.click(screen.getByRole('radio', { name: 'Align right' }))
    expect(frame().align).toBe('right')
    act(() => {
      undoBook()
    })
    expect(frame().align).toBeUndefined()
  })
})

describe('the field', () => {
  it('writes as typed; one stay is one step, the next stay its own', () => {
    render(<Text />)
    act(() => {
      field().focus()
    })
    typeInField('Hi t')
    typeInField('Hi there')
    expect(frame().content).toEqual({ type: 'static', text: 'Hi there' })
    act(() => {
      field().blur()
    })
    act(() => {
      field().focus()
    })
    typeInField('Hi there!')
    act(() => {
      field().blur()
    })
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'Hi there' })
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'Hi' })
    expect(steps()).toBeNull()
  })

  it('a stay is not begun by focus elsewhere in the section', () => {
    render(<Text />)
    act(() => {
      screen.getByRole('radio', { name: 'Body' }).focus()
    })
    typeInField('A')
    typeInField('AB')
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'A' })
  })

  it('a stay ends with the field’s own blur, not another part’s', () => {
    render(<Text />)
    act(() => {
      field().focus()
    })
    typeInField('A')
    fireEvent.blur(screen.getByRole('radio', { name: 'Body' }))
    typeInField('AB')
    act(() => {
      field().blur()
    })
    typeInField('ABC')
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'AB' })
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'Hi' })
  })

  it('keeps a part in a text already live, a photo frame on the spread or not', () => {
    seed([text({ content: { type: 'template', template: 'A' } })])
    render(<Text />)
    typeInField(`A${partChar('Spread')}`)
    expect(frame().content).toEqual({ type: 'template', template: 'A{spread}' })
  })

  it('a part typed into a static text makes it live and anchored, in the stay’s one step', () => {
    render(<Text />)
    act(() => {
      field().focus()
    })
    typeInField(`Hi ${partChar('Caption')}`)
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Hi {caption}',
    })
    expect(frame().anchorFrameId).toBe('p1')
    act(() => {
      field().blur()
    })
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'Hi' })
    expect(frame().anchorFrameId).toBeUndefined()
    expect(steps()).toBeNull()
  })

  it('leaves a part out with no photo frame to read, the words stay', () => {
    seed([text()])
    render(<Text />)
    typeInField(`Hi ${partChar('Date')}!`)
    expect(frame().content).toEqual({ type: 'static', text: 'Hi !' })
  })

  it('shows a live text’s parts as chips', () => {
    seed([
      ...photos(),
      text({
        content: { type: 'template', template: '{date} · {caption}' },
        anchorFrameId: 'p1',
      }),
    ])
    render(<Text />)
    const chips = [...field().querySelectorAll('.pk-insp-chip')].map(
      (c) => c.textContent,
    )
    expect(chips).toEqual(['Date', 'Caption'])
  })

  it('shows the old `{title}` as a `Title` chip that keeps its tag as typed around and through Undo / Redo (M349)', () => {
    seed([
      ...photos(),
      text({
        content: { type: 'template', template: 'Sea {title}' },
        anchorFrameId: 'p1',
      }),
    ])
    render(<Text />)
    const el = field()
    const chips = () =>
      [...el.querySelectorAll('.pk-insp-chip')].map((c) => c.textContent)
    expect(chips()).toEqual(['Title'])
    // no tag as words
    expect(el.textContent).toBe('Sea Title')
    fireEvent.focus(el)
    el.append('!')
    fireEvent.input(el)
    el.prepend('A ')
    fireEvent.input(el)
    expect(frame().content).toEqual({
      type: 'template',
      template: 'A Sea {title}!',
    })
    // the stay is one step: Undo gives the words before it, Redo the stay's
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Sea {title}',
    })
    act(() => {
      redoBook()
    })
    expect(frame().content).toEqual({
      type: 'template',
      template: 'A Sea {title}!',
    })
    expect(chips()).toEqual(['Title'])
  })

  it('an old `{title}` chip taken out and brought back by the field’s own undo keeps its tag; Insert’s is `{bookTitle}` (M353)', () => {
    seed([
      ...photos(),
      text({
        content: { type: 'template', template: 'Sea {title} {spread}' },
        anchorFrameId: 'p1',
      }),
    ])
    render(<Text />)
    const el = field()
    const chip = need(el.querySelector('.pk-insp-chip'), 'Title chip')
    const after = chip.nextSibling
    fireEvent.focus(el)
    // Backspace over the chip, then the field's own Ctrl Z puts it back in its place
    chip.remove()
    fireEvent.input(el)
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Sea  {spread}',
    })
    el.insertBefore(chip, after)
    fireEvent.input(el)
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Sea {title} {spread}',
    })
    // a stay taken out chip waits for its undo: Insert still puts in the book's title
    chip.remove()
    fireEvent.input(el)
    fireEvent.blur(el)
    fireEvent.click(
      need(
        screen
          .getByRole('group', { name: 'Insert' })
          .querySelectorAll('button')[1],
        'Insert Title',
      ),
    )
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Sea  {spread}{bookTitle}',
    })
  })

  it('a `Title` chip that comes in with none taken out in its stay is the book’s title (M353)', () => {
    seed([
      ...photos(),
      text({
        content: { type: 'template', template: 'Sea {title}' },
        anchorFrameId: 'p1',
      }),
    ])
    render(<Text />)
    const el = field()
    const chip = () => need(el.querySelector('.pk-insp-chip'), 'Title chip')
    const last = () => need(el.lastElementChild, 'last chip')
    // before any stay
    el.prepend(chip().cloneNode(true))
    fireEvent.input(el)
    expect(frame().content).toEqual({
      type: 'template',
      template: '{bookTitle}Sea {title}',
    })
    // one stay takes the old chip out; the next stay's new chip is not it
    fireEvent.focus(el)
    last().remove()
    fireEvent.input(el)
    expect(frame().content).toEqual({
      type: 'template',
      template: '{bookTitle}Sea ',
    })
    fireEvent.blur(el)
    fireEvent.focus(el)
    el.append(chip().cloneNode(true))
    fireEvent.input(el)
    expect(frame().content).toEqual({
      type: 'template',
      template: '{bookTitle}Sea {bookTitle}',
    })
  })
})

describe('Insert', () => {
  const button = (name: string) =>
    screen
      .getByRole('group', { name: 'Insert' })
      .querySelector<HTMLButtonElement>(
        `button:nth-child(${String(['Date', 'Title', 'Caption', 'Camera', 'Spread'].indexOf(name) + 1)})`,
      )

  const click = (name: string) => {
    const b = button(name)
    if (b === null) throw new Error(name)
    fireEvent.click(b)
  }

  it('puts a part at the end with no caret: live, anchored, one step', () => {
    render(<Text />)
    click('Spread')
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Hi{spread}',
    })
    expect(frame().anchorFrameId).toBe('p1')
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'Hi' })
    expect(steps()).toBeNull()
  })

  it('adds to a live text with no second live op', () => {
    seed([
      ...photos(),
      text({
        content: { type: 'template', template: 'A' },
        anchorFrameId: 'p2',
      }),
    ])
    render(<Text />)
    click('Date')
    expect(frame().content).toEqual({ type: 'template', template: 'A{date}' })
    expect(frame().anchorFrameId).toBe('p2')
  })

  it('puts nothing in with no photo frame to read', () => {
    seed([text()])
    render(<Text />)
    click('Caption')
    expect(frame().content).toEqual({ type: 'static', text: 'Hi' })
  })

  it('Title put in over an old `{title}` picked on the page is the book’s title (M349)', () => {
    seed([
      ...photos(),
      text({
        content: { type: 'template', template: 'Sea {title}' },
        anchorFrameId: 'p1',
      }),
    ])
    const typing = { frameId: 't', at: 5, from: 4, key: 'stay-9' }
    act(() => {
      typeIn(typing)
    })
    render(
      <>
        <TypingField
          spreadId="s1"
          typing={typing}
          text={`Sea ${partChar('Title')}`}
          box={{ x: 0, y: 0, w: 0.5, h: 0.1 }}
          words={() => null}
          onLeave={() => undefined}
        />
        <Text />
      </>,
    )
    click('Title')
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Sea {bookTitle}',
    })
  })

  it('while typed in on the page: at the page’s caret, in place of its pick, in the stay’s one step', () => {
    seed([...photos(), text({ content: { type: 'static', text: 'Hello' } })])
    const typing = { frameId: 't', at: 3, from: 1, key: 'stay-1' }
    act(() => {
      typeIn(typing)
    })
    render(
      <>
        <TypingField
          spreadId="s1"
          typing={typing}
          text="Hello"
          box={{ x: 0, y: 0, w: 0.5, h: 0.1 }}
          words={() => null}
          onLeave={() => undefined}
        />
        <Text />
      </>,
    )
    click('Caption')
    expect(frame().content).toEqual({
      type: 'template',
      template: 'H{caption}lo',
    })
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'static', text: 'Hello' })
    expect(steps()).toBeNull()
  })

  it('typed in on the page with no photo frame: nothing goes in', () => {
    seed([text({ content: { type: 'static', text: 'Hello' } })])
    const typing = { frameId: 't', at: 5, from: 5, key: 'stay-2' }
    act(() => {
      typeIn(typing)
    })
    render(
      <>
        <TypingField
          spreadId="s1"
          typing={typing}
          text="Hello"
          box={{ x: 0, y: 0, w: 0.5, h: 0.1 }}
          words={() => null}
          onLeave={() => undefined}
        />
        <Text />
      </>,
    )
    click('Caption')
    expect(frame().content).toEqual({ type: 'static', text: 'Hello' })
    expect(document.querySelector('textarea')?.value).toBe('Hello')
  })

  it('another frame typed in on the page: at this frame’s end', () => {
    seed([...photos(), text(), makeFrame({ id: 'u', kind: 'text', z: 3 })])
    act(() => {
      typeIn({ frameId: 'u', at: 0, from: 0, key: 'stay-3' })
    })
    render(<Text />)
    click('Title')
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Hi{bookTitle}',
    })
  })

  it('another frame’s field on the page: at this frame’s end, that field untouched', () => {
    seed([
      ...photos(),
      text(),
      makeFrame({
        id: 'u',
        kind: 'text',
        z: 3,
        content: { type: 'static', text: 'Other' },
      }),
    ])
    const typing = { frameId: 'u', at: 2, from: 2, key: 'stay-4' }
    act(() => {
      typeIn(typing)
    })
    render(
      <>
        <TypingField
          spreadId="s1"
          typing={typing}
          text="Other"
          box={{ x: 0, y: 0, w: 0.5, h: 0.1 }}
          words={() => null}
          onLeave={() => undefined}
        />
        <Text />
      </>,
    )
    click('Title')
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Hi{bookTitle}',
    })
    expect(document.querySelector('textarea')?.value).toBe('Other')
  })

  it('typed in with no field drawn yet: at the end', () => {
    act(() => {
      typeIn({ frameId: 't', at: 1, from: 1, key: 'stay-5' })
    })
    render(<Text />)
    click('Camera')
    expect(frame().content).toEqual({
      type: 'template',
      template: 'Hi{camera}',
    })
  })

  it('two parts put in are two steps', () => {
    render(<Text />)
    click('Date')
    click('Title')
    act(() => {
      undoBook()
    })
    expect(frame().content).toEqual({ type: 'template', template: 'Hi{date}' })
  })
})

describe('From photo', () => {
  const live = (anchorFrameId?: string) =>
    text({
      content: { type: 'template', template: '{caption}' },
      ...(anchorFrameId === undefined ? {} : { anchorFrameId }),
    })

  it('lists the spread’s photos and re-points the words, one step', async () => {
    seed([...photos(), live('p1')])
    render(<Text />)
    const pick = screen.getByRole('button', { name: /From photo/ })
    expect(pick.textContent).toContain('Photo on page 2')
    fireEvent.click(pick)
    const rows = await screen.findAllByRole('option')
    expect(rows.map((r) => r.textContent)).toEqual([
      'Photo on page 2',
      'Photo on page 3',
    ])
    fireEvent.click(
      await screen.findByRole('option', { name: 'Photo on page 3' }),
    )
    expect(frame().anchorFrameId).toBe('p2')
    act(() => {
      undoBook()
    })
    expect(frame().anchorFrameId).toBe('p1')
    expect(steps()).toBeNull()
  })

  it('makes a template with no anchor read the photo picked, one step', async () => {
    seed([...photos(), live()])
    render(<Text />)
    fireEvent.click(screen.getByRole('button', { name: /From photo/ }))
    fireEvent.click(
      await screen.findByRole('option', { name: 'Photo on page 3' }),
    )
    expect(frame().anchorFrameId).toBe('p2')
    act(() => {
      undoBook()
    })
    expect(frame().anchorFrameId).toBeUndefined()
  })

  it('is off with the kit’s reason when the spread has no photo frame', () => {
    seed([live()])
    render(<Text />)
    const pick = screen.getByRole('button', { name: /From photo/ })
    expect(
      pick.hasAttribute('disabled') ||
        pick.getAttribute('aria-disabled') === 'true' ||
        pick.closest('[data-disabled]') !== null,
    ).toBe(true)
    expect(pick.textContent).toContain('No photo on this spread')
  })
})

describe('the hidden-line warning', () => {
  it('says how many lines are left out', () => {
    render(<Text />)
    act(() => {
      setHidden('t', 2)
    })
    expect(screen.getByRole('status').textContent).toBe(
      'Text overflows the frame, 2 lines hidden',
    )
    act(() => {
      setHidden('t', 1)
    })
    expect(screen.getByRole('status').textContent).toBe(
      'Text overflows the frame, 1 line hidden',
    )
  })
})

describe('a master’s text on its own page (rd-prod-w4 P32b)', () => {
  function seedMaster() {
    resetBookStore({
      book: makeBook({
        settings: { trim: { widthMm: 200, heightMm: 200 } },
        parents: [{ id: 'pa', name: 'Master A', frames: [text()], guides: [] }],
        defaultParentId: 'pa',
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({ id: 's1', frames: photos() }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    act(() => {
      // the opener spread keeps its own pick under the master's page
      open('s1')
      pickFrame('p1')
      openMaster('pa')
      setFrameSelection({ spreadId: 'pa', frameIds: ['t'] })
    })
  }

  const masterText = () => {
    const f = getBookStoreSnapshot().book.parents?.[0]?.frames[0]
    if (f === undefined) throw new Error('no master text')
    return f
  }

  afterEach(() => {
    act(() => {
      closeMaster()
      resetFrameSelection()
    })
  })

  it('offers Title and Spread, no From photo; a part makes it live with no photo and no anchor, one step', () => {
    seedMaster()
    render(<Text />)
    const insert = screen.getByRole('group', { name: 'Insert' })
    expect(
      Array.from(insert.querySelectorAll('button'), (b) => b.textContent),
    ).toEqual(['Title', 'Spread'])
    expect(screen.queryByText('From photo')).toBeNull()
    fireEvent.click(within(insert).getByRole('button', { name: /Spread/ }))
    expect(masterText().content).toEqual({
      type: 'template',
      template: 'Hi{spread}',
    })
    expect(masterText().anchorFrameId).toBeUndefined()
    act(() => {
      undoBook()
    })
    expect(masterText().content).toEqual({ type: 'static', text: 'Hi' })
  })
})
