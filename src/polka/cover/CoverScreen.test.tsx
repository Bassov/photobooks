import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp } from '../../core'
import { makeBook, makeBookWithAsset } from '../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { end, start } from '../editor/state/carry'
import { getView, openCover, resetView } from '../editor/state/view'
import { CoverScreen } from './CoverScreen'

/** happy-dom has no font set; the kit's spine fit listens to it. */
beforeAll(() => {
  if ('fonts' in document) return
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: new EventTarget(),
  })
})

/** A 280 × 210 book of 110 pages with no photo on its cover. */
function seed(): void {
  let book = makeBook()
  book = applyBookOp(book, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  book = applyBookOp(book, { type: 'setPageCount', pages: 110 })
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** A toggle button's pressed state, as the kit's groups mark the current pick. */
const pressed = (el: Element) => el.getAttribute('aria-pressed')

const titleFont = () => getBookStoreSnapshot().book.cover.style.titleFont

describe('CoverScreen', () => {
  beforeEach(seed)
  afterEach(() => {
    cleanup()
    resetBookStore()
  })

  it('draws the set over the book: the three faces, the spine note, the bar', () => {
    const { container } = render(<CoverScreen />)
    expect(screen.getByRole('group', { name: 'Cover' })).toBeTruthy()
    const faces = container.querySelectorAll('.pk-coverset-face')
    expect([...faces].map((f) => f.getAttribute('data-face'))).toEqual([
      'back',
      'spine',
      'front',
    ])
    expect(container.querySelector('.pk-tnote')?.textContent).toBe(
      'Spine 30 mm for 110 pages',
    )
    const front = container.querySelector('.pk-coverset-face .pk-cover-C')
    expect(front).toBeTruthy()
    expect(screen.getByRole('toolbar', { name: 'Cover' })).toBeTruthy()
  })

  it('a pick in the Title font list sets the title font, one undo step back', async () => {
    render(<CoverScreen />)
    fireEvent.click(screen.getByRole('button', { name: /^Title font: / }))
    const inter = await screen.findByRole('option', { name: 'Inter' })
    expect(screen.queryByText(/Add a font file/)).toBeNull()
    fireEvent.click(inter)
    await waitFor(() => {
      expect(titleFont()).toBe('sans')
    })
    act(() => {
      undoBook()
    })
    expect(titleFont()).toBe('serif-italic')
  })

  it('the Design group: a pick is the book’s design word, one undo step back to none', () => {
    const { container } = render(<CoverScreen />)
    const design = screen.getByRole('group', { name: 'Design' })
    const picks = design.querySelectorAll('button')
    expect(picks).toHaveLength(4)
    // the book has no design: it reads Type only, and that thumbnail is the current one
    expect(pressed(screen.getByRole('button', { name: 'Type only' }))).toBe(
      'true',
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Photo with a title band' }),
    )
    expect(getBookStoreSnapshot().book.cover.style.design).toBe('band')
    expect(
      container.querySelector('.pk-coverset-face[data-face="front"] .pk-cover')
        ?.className,
    ).toContain('pk-cover-D')
    act(() => {
      undoBook()
    })
    expect('design' in getBookStoreSnapshot().book.cover.style).toBe(false)
  })

  it('the Colour group: six swatches, a pick is the book’s cloth, one undo step', () => {
    const { container } = render(<CoverScreen />)
    const colour = screen.getByRole('group', { name: 'Colour' })
    const names = [...colour.querySelectorAll('button')].map((b) =>
      b.getAttribute('aria-label'),
    )
    expect(names).toEqual([
      '#3e3c3b',
      '#1f5a73',
      '#829394',
      '#cdb88f',
      '#eee6df',
      '#1d1d1f',
    ])
    fireEvent.click(screen.getByRole('button', { name: '#1d1d1f' }))
    expect(getBookStoreSnapshot().book.cover.style.backFill).toBe('#1d1d1f')
    expect(pressed(screen.getByRole('button', { name: '#1d1d1f' }))).toBe(
      'true',
    )
    // the text places stand light on the near-black at once
    expect(
      container
        .querySelector('.pk-covertext[data-place="back"]')
        ?.getAttribute('data-tone'),
    ).toBe('light')
    act(() => {
      undoBook()
    })
    expect(getBookStoreSnapshot().book.cover.style.backFill).toBe('#3e3c3b')
  })

  it('a book saved with another colour shows it first', () => {
    act(() => {
      dispatchBookOp({ type: 'setCoverStyle', patch: { backFill: '#aa0000' } })
    })
    render(<CoverScreen />)
    const colour = screen.getByRole('group', { name: 'Colour' })
    const first = colour.querySelector('button')
    expect(first?.getAttribute('aria-label')).toBe('#aa0000')
    expect(first && pressed(first)).toBe('true')
    expect(colour.querySelectorAll('button')).toHaveLength(7)
  })

  it('the texts are typed in place: Enter keeps, one undo step; Esc returns the words', () => {
    const { container } = render(<CoverScreen />)
    const text = (panel: 'front' | 'back' | 'spine') =>
      getBookStoreSnapshot().book.cover[panel].text
    // the empty back says what goes there; a click starts typing it
    fireEvent.click(screen.getByRole('button', { name: /^Back text: / }))
    const back = screen.getByRole('textbox', { name: 'Back text' })
    fireEvent.change(back, { target: { value: 'Ten days north' } })
    expect(
      container.querySelector('.pk-covertext[data-place="back"]')?.textContent,
    ).toContain('Ten days north')
    fireEvent.keyDown(back, { key: 'Enter' })
    expect(text('back')).toBe('Ten days north')
    // Esc on the title: its words stay
    const before = text('front')
    fireEvent.click(screen.getByRole('button', { name: /^Front title: / }))
    const title = screen.getByRole('textbox', { name: 'Front title' })
    fireEvent.change(title, { target: { value: 'Gone' } })
    fireEvent.keyDown(title, { key: 'Escape' })
    expect(text('front')).toBe(before)
    expect(screen.queryByRole('textbox')).toBeNull()
    act(() => {
      undoBook()
    })
    expect(text('back')).toBe('')
  })

  it('the spine is typed in its field over the front', () => {
    render(<CoverScreen />)
    fireEvent.click(screen.getByRole('button', { name: /^Spine text: / }))
    const field = screen.getByRole('textbox', { name: 'Spine text' })
    fireEvent.change(field, { target: { value: 'Islands' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(getBookStoreSnapshot().book.cover.spine.text).toBe('Islands')
    // Esc in the field: the spine's words stay
    fireEvent.click(screen.getByRole('button', { name: /^Spine text: / }))
    const again = screen.getByRole('textbox', { name: 'Spine text' })
    fireEvent.change(again, { target: { value: 'Gone' } })
    fireEvent.keyDown(again, { key: 'Escape' })
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(getBookStoreSnapshot().book.cover.spine.text).toBe('Islands')
  })

  it('Type only sets the title place in lines', () => {
    act(() => {
      dispatchBookOp({
        type: 'setCoverText',
        panel: 'front',
        text: 'Islands of the north',
      })
    })
    const { container } = render(<CoverScreen />)
    const title = container.querySelector(
      '.pk-coverset-face[data-face="front"] .pk-covertext[data-place="title"]',
    )
    expect(
      title?.querySelectorAll('.pk-covertext-line').length,
    ).toBeGreaterThan(0)
  })

  it('the front’s photo: selected by Enter on its key, the bar without Caption; Remove leaves the focus on the front', () => {
    const asset = makeBookWithAsset('a1')
    act(() => {
      resetBookStore({
        book: applyBookOp(
          { ...getBookStoreSnapshot().book, ...pick(asset) },
          { type: 'setCoverPhoto', assetId: 'a1' },
        ),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    const { container } = render(<CoverScreen />)
    const front = container.querySelector(
      '.pk-coverset-face[data-face="front"]',
    )
    const key = screen.getByRole('button', { name: 'Cover photo' })
    expect(front?.contains(key)).toBe(true)
    fireEvent.keyDown(key, { key: 'Enter' })
    expect(container.querySelector('.pk-coverphoto-ring')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Caption' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(getBookStoreSnapshot().book.cover.front.assetId).toBeUndefined()
    expect(container.querySelector('.pk-coverphoto-ring')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cover photo' }),
    )
  })
})

describe('CoverScreen: the pager walks the sequence (P36b)', () => {
  beforeEach(() => {
    seed()
    act(() => {
      openCover()
    })
  })
  afterEach(() => {
    cleanup()
    resetView()
    resetBookStore()
  })

  const key = (k: string, target: Window | Element = window) => {
    act(() => {
      fireEvent.keyDown(target, { key: k })
    })
  }
  const firstSpread = () => getBookStoreSnapshot().book.spreads[0]?.id

  it('Previous is off; Next is the front endpaper while endpapers are on, else the first spread (Q1, Q2)', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: true })
    render(<CoverScreen />)
    expect(
      screen
        .getByRole('button', { name: 'Previous spread' })
        .hasAttribute('disabled'),
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Next spread' }))
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'front' })
    act(() => {
      openCover()
      dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next spread' }))
    expect(getView()).toMatchObject({ view: 'spread', spreadId: firstSpread() })
  })

  it('→ walks on, ← stays on the Cover, Esc goes back to the whole book (Q1, Q3)', () => {
    dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    render(<CoverScreen />)
    key('ArrowLeft')
    expect(getView().view).toBe('cover')
    key('ArrowRight')
    expect(getView()).toMatchObject({ view: 'spread', spreadId: firstSpread() })
    act(() => {
      openCover()
    })
    key('Escape')
    expect(getView().view).toBe('book')
    key('Escape')
    expect(getView().view).toBe('book')
  })

  it('Esc in a text place returns its words and stays; with the photo picked Esc lets it go first', () => {
    const asset = makeBookWithAsset('a1')
    act(() => {
      resetBookStore({
        book: applyBookOp(
          { ...getBookStoreSnapshot().book, ...pick(asset) },
          { type: 'setCoverPhoto', assetId: 'a1' },
        ),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    const { container } = render(<CoverScreen />)
    fireEvent.click(screen.getByRole('button', { name: /^Front title: / }))
    key('Escape', screen.getByRole('textbox', { name: 'Front title' }))
    expect(getView().view).toBe('cover')
    fireEvent.keyDown(screen.getByRole('button', { name: 'Cover photo' }), {
      key: 'Enter',
    })
    expect(container.querySelector('.pk-coverphoto-ring')).not.toBeNull()
    key('ArrowRight')
    expect(getView().view).toBe('cover')
    key('Escape')
    expect(container.querySelector('.pk-coverphoto-ring')).toBeNull()
    expect(getView().view).toBe('cover')
    key('Escape')
    expect(getView().view).toBe('book')
  })
})

describe('CoverScreen carry status (M290)', () => {
  beforeEach(seed)
  afterEach(() => {
    act(() => {
      end()
    })
    cleanup()
    resetBookStore()
  })

  const carried = () => {
    act(() => {
      start({ kind: 'photos', assetIds: ['a1'] })
    })
    return screen.getByRole('status').textContent
  }

  it('a tray photo carried says the kit’s Cover sentence', () => {
    render(<CoverScreen />)
    expect(document.querySelector('.pk-status')).toBeNull()
    expect(carried()).toBe('Drop on the front to make it the cover’s photo')
  })

  it('on a front saved as Type only it says that front takes no photo', () => {
    act(() => {
      dispatchBookOp({ type: 'setCoverStyle', patch: { design: 'type' } })
    })
    render(<CoverScreen />)
    expect(carried()).toBe(
      'Type only has no photo. Pick another design to add one',
    )
  })
})

/** A fixture book's photo: its asset and gallery. */
const pick = ({ assets, gallery }: ReturnType<typeof makeBookWithAsset>) => ({
  assets,
  gallery,
})
