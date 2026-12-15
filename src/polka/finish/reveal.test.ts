import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cellOf, holds, reveal } from './reveal'

/** Each cell's `scrollIntoView`. */
const scrolls = new Map<Element, ReturnType<typeof vi.fn>>()

/** The kit's whole book as `book/Flatplan` names it: a section, a list, a cell per spread. */
function plan(names: readonly string[]): HTMLElement[] {
  const section = document.createElement('section')
  section.setAttribute('aria-label', 'Whole book')
  const list = section.appendChild(document.createElement('div'))
  list.setAttribute('role', 'list')
  const cells = names.map((name) => {
    const cell = list.appendChild(document.createElement('div'))
    cell.setAttribute('role', 'listitem')
    cell.setAttribute('aria-label', name)
    const scroll = vi.fn()
    scrolls.set(cell, scroll)
    cell.scrollIntoView = scroll
    return cell
  })
  document.body.appendChild(section)
  return cells
}

/** The `scrollIntoView` of a cell drawn by `plan`. */
const scrolled = (cell: HTMLElement | undefined) => {
  const scroll = cell === undefined ? undefined : scrolls.get(cell)
  if (scroll === undefined) throw new Error('no such cell')
  return scroll
}

let frames: (() => void)[] = []

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => {
    frames.push(fn)
    return frames.length
  })
})

afterEach(() => {
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/** Runs the frames asked for so far, `n` times over. */
function runFrames(n: number) {
  for (let i = 0; i < n; i++) {
    for (const fn of frames.splice(0)) fn()
  }
}

describe('holds', () => {
  it('reads a spread’s pages, a single page and the notes after a comma', () => {
    expect(holds('Pages 2–3', 2)).toBe(true)
    expect(holds('Pages 2–3', 3)).toBe(true)
    expect(holds('Pages 2–3', 4)).toBe(false)
    expect(holds('Pages 2–3', 1)).toBe(false)
    expect(holds('1', 1)).toBe(true)
    expect(holds('Page 20', 20)).toBe(true)
    expect(holds('20', 2)).toBe(false)
    expect(holds('Pages 8–9, 1 missing, 2 empty', 9)).toBe(true)
  })

  it('takes no other cell', () => {
    expect(holds('Cover', 1)).toBe(false)
    expect(holds('Pages 2–3 more', 2)).toBe(false)
    expect(holds('x Pages 2–3', 2)).toBe(false)
    expect(holds('', 0)).toBe(false)
  })
})

describe('cellOf', () => {
  it('finds the cell of the page in the whole book only', () => {
    const outside = document.body.appendChild(document.createElement('div'))
    outside.setAttribute('role', 'listitem')
    outside.setAttribute('aria-label', 'Pages 4–5')
    const cells = plan(['1', 'Pages 2–3', 'Pages 4–5, 1 missing'])
    expect(cellOf(document, 5)).toBe(cells[2])
    expect(cellOf(document, 1)).toBe(cells[0])
    expect(cellOf(document, 7)).toBeNull()
  })

  it('is null with no whole book drawn', () => {
    expect(cellOf(document, 1)).toBeNull()
  })
})

describe('reveal', () => {
  it('scrolls the cell to the middle', () => {
    const cells = plan(['1', 'Pages 2–3'])
    reveal(3)
    expect(scrolled(cells[1])).toHaveBeenCalledWith({
      block: 'center',
      inline: 'nearest',
    })
    expect(scrolled(cells[0])).not.toHaveBeenCalled()
    expect(frames).toHaveLength(0)
  })

  it('looks again on the next frames while the whole book draws', () => {
    reveal(2)
    runFrames(3)
    const cells = plan(['1', 'Pages 2–3'])
    expect(scrolled(cells[1])).not.toHaveBeenCalled()
    runFrames(1)
    expect(scrolled(cells[1])).toHaveBeenCalledTimes(1)
    expect(frames).toHaveLength(0)
  })

  it('gives up after thirty frames', () => {
    reveal(2)
    runFrames(28)
    expect(frames).toHaveLength(1)
    runFrames(1)
    expect(frames).toHaveLength(0)
    const cells = plan(['Pages 2–3'])
    runFrames(5)
    expect(scrolled(cells[0])).not.toHaveBeenCalled()
  })

  it('looks once when asked for one try', () => {
    reveal(2, 1)
    expect(frames).toHaveLength(0)
  })
})
