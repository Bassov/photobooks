import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import { resetBookStore } from '../../editor/bookStore'
import { CoverFaceHost } from './CoverFaceHost'

describe('CoverFaceHost', () => {
  afterEach(() => {
    cleanup()
    resetBookStore()
  })

  it('draws the open book front as the kit face, in place of its cell, and a click opens', () => {
    const book = makeBook()
    resetBookStore({
      book: {
        ...book,
        cover: {
          ...book.cover,
          style: { ...book.cover.style, backFill: '#204060' },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const onOpen = vi.fn()
    const { container } = render(<CoverFaceHost onOpen={onOpen} />)
    const face = container.querySelector<HTMLElement>(
      '.pk-cover[data-face="front"]',
    )
    expect(face?.style.getPropertyValue('--cloth')).toBe('#204060')
    // the wrapper takes no box: the face fills the cell as the kit's does
    expect(face?.parentElement?.style.display).toBe('contents')
    fireEvent.click(face ?? container)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('draws the face with no wrapper and no click when nothing opens (Finish’s side)', () => {
    resetBookStore({
      book: makeBook({ title: 'Lake' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const { container } = render(
      <div className="po-side">
        <CoverFaceHost />
      </div>,
    )
    const face = container.querySelector(
      '.po-side > .pk-cover[data-face="front"]',
    )
    expect(face?.querySelector('.pk-cover-title')?.textContent).toBe('Lake')
  })

  it('draws the back with its text for the Back cover cell', () => {
    const book = makeBook()
    resetBookStore({
      book: {
        ...book,
        cover: {
          ...book.cover,
          back: { ...book.cover.back, text: 'Twelve days in the north' },
        },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const { container } = render(<CoverFaceHost onOpen={vi.fn()} face="back" />)
    const face = container.querySelector('.pk-cover[data-face="back"]')
    expect(face?.textContent).toContain('Twelve days in the north')
    expect(container.querySelector('.pk-cover[data-face="front"]')).toBeNull()
  })
})
