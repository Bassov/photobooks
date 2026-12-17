import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, Frame as BookFrame } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { setFrameSelection } from '../../../../editor/frameSelection'
import { open, pickFrame, resetView } from '../../state/view'
import { Frame } from './slots/Frame'

// Spec rd-prod-w3 §9 P25c: the Frame section's Style list (`None`, the built-in three, the book's own, `Save as a
// style…`) and Mat, Line, Corners over the book's frame styles; each commit one named undo step; ranges 0–10, 0–2,
// 0–12 mm clamped on leaving.

function seed(frames: BookFrame[], frameStyles: Book['frameStyles'] = {}) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: { a: {} },
      gallery: ['a'],
      frameStyles,
      spreads: [makeSpread({ id: 's1', frames })],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
    pickFrame('hero')
  })
}

const hero = makeFrame({
  id: 'hero',
  assetId: 'a',
  rect: { x: 300, y: 18, width: 159, height: 84.5 },
  z: 1,
})
const other = makeFrame({ id: 'other', z: 0 })

const book = () => getBookStoreSnapshot().book
const frameOf = (id: string) =>
  book().spreads[0]?.frames.find((f) => f.id === id)
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name })
const styleButton = () => screen.getByRole('button', { name: /Style/ })

function commit(name: string, value: string) {
  const input = field(name)
  act(() => {
    input.focus()
  })
  fireEvent.change(input, { target: { value } })
  act(() => {
    input.blur()
  })
}

function openList() {
  const button = styleButton()
  act(() => {
    button.focus()
  })
  fireEvent.keyDown(button, { key: 'ArrowDown' })
  fireEvent.keyUp(button, { key: 'ArrowDown' })
}

function choose(name: string) {
  openList()
  fireEvent.click(screen.getByRole('option', { name }))
}

beforeEach(() => {
  seed([other, hero])
})

afterEach(() => {
  cleanup()
  act(() => {
    setFrameSelection(null)
    resetView()
  })
})

describe('StylesHost (P25c)', () => {
  it('lists None, the built-in three, the book’s own by name and Save as a style…', () => {
    seed([other, hero], {
      'style-1': { matMm: 2, name: 'Mine' },
      'style-2': { strokeMm: 1 },
      'white-mat': { matMm: 3 },
    })
    render(<Frame />)
    openList()
    const names = screen.getAllByRole('option').map((o) => o.textContent)
    expect(names).toEqual([
      'None',
      'White mat',
      'Hairline',
      'Soft corners',
      'Mine',
      'Style 2',
      'Save as a style…',
    ])
  })

  it('gives the frame a built-in style as one named step; None takes it off', () => {
    render(<Frame />)
    choose('White mat')
    expect(frameOf('hero')?.frameStyleId).toBe('white-mat')
    expect(book().frameStyles['white-mat']?.matMm).toBe(3)
    expect(getHistorySnapshot().undoLabel).toBe('Frame style')
    expect(styleButton().textContent).toContain('White mat')
    expect(field('Mat').value).toBe('3')
    choose('None')
    expect(frameOf('hero')?.frameStyleId).toBeUndefined()
    expect(screen.queryByRole('textbox', { name: 'Mat' })).toBeNull()
  })

  it('gives the frame an own style', () => {
    seed([other, hero], { 'style-1': { cornerRadiusMm: 5, name: 'Round' } })
    render(<Frame />)
    choose('Round')
    expect(frameOf('hero')?.frameStyleId).toBe('style-1')
    expect(field('Corners').value).toBe('5')
  })

  it('edits the style by Mat, Line, Corners, each commit its own step, so every frame of it follows', () => {
    seed(
      [
        { ...other, frameStyleId: 'white-mat' },
        { ...hero, frameStyleId: 'white-mat' },
      ],
      { 'white-mat': { matMm: 3, matColor: '#ffffff' } },
    )
    render(<Frame />)
    commit('Mat', '5')
    commit('Mat', '6')
    commit('Line', '0.5')
    commit('Corners', '2')
    expect(book().frameStyles['white-mat']).toEqual({
      matMm: 6,
      matColor: '#ffffff',
      strokeMm: 0.5,
      cornerRadiusMm: 2,
    })
    expect(getHistorySnapshot().undoLabel).toBe('Edit frame style')
    expect(frameOf('other')?.frameStyleId).toBe('white-mat')
    act(() => {
      undoBook()
      undoBook()
      undoBook()
    })
    expect(book().frameStyles['white-mat']?.matMm).toBe(5)
    act(() => {
      undoBook()
    })
    expect(book().frameStyles['white-mat']?.matMm).toBe(3)
  })

  it('clamps Mat, Line, Corners to 0–10, 0–2, 0–12 mm on leaving', () => {
    seed([other, { ...hero, frameStyleId: 'style-1' }], { 'style-1': {} })
    render(<Frame />)
    commit('Mat', '99')
    commit('Line', '9')
    commit('Corners', '40')
    expect(book().frameStyles['style-1']).toEqual({
      matMm: 10,
      strokeMm: 2,
      cornerRadiusMm: 12,
    })
    commit('Mat', '-3')
    expect(book().frameStyles['style-1']?.matMm).toBe(0)
    expect(field('Mat').value).toBe('0')
  })

  it('opens the dialog with the proposed name and saves the frame’s numbers under it', () => {
    seed([other, { ...hero, frameStyleId: 'white-mat' }], {
      'white-mat': { matMm: 4 },
    })
    render(<Frame />)
    choose('Save as a style…')
    const name = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Name',
    })
    expect(name.value).toBe('White mat 2')
    fireEvent.change(name, { target: { value: '  Wide mat  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save style' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    const id = frameOf('hero')?.frameStyleId ?? ''
    expect(book().frameStyles[id]).toEqual({ matMm: 4, name: 'Wide mat' })
    expect(getHistorySnapshot().undoLabel).toBe('New frame style')
    expect(styleButton().textContent).toContain('Wide mat')
  })

  it('proposes New style for a frame with none', () => {
    render(<Frame />)
    choose('Save as a style…')
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value,
    ).toBe('New style')
  })
})
