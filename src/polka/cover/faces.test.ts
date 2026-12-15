import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'

// a fresh module each test: its face tables are built inside the test
let faces: typeof import('./faces')
beforeEach(async () => {
  vi.resetModules()
  faces = await import('./faces')
})

/** A book whose one spread holds a photo frame and text frames of these styles. */
const withText = (...styles: ('title' | 'caption' | 'body')[]): Book =>
  makeBook({
    spreads: [
      makeSpread({
        frames: [
          makeFrame({ id: 'photo' }),
          ...styles.map((styleId, i) =>
            makeFrame({
              id: `t${String(i)}`,
              kind: 'text',
              styleId,
              content: { type: 'static', text: 'Байкал' },
            }),
          ),
        ],
      }),
    ],
  })

const inBook = (b: Book) =>
  faces
    .facesOf(b)
    .filter((f) => f.inBook === true)
    .map((f) => f.name)

describe('faces', () => {
  it('offers the book faces Lora, Lora Italic and Inter in their Variable families', () => {
    expect(faces.FACES).toEqual([
      { name: 'Lora', family: "'Lora Variable', serif" },
      { name: 'Lora Italic', family: "'Lora Variable', serif", italic: true },
      { name: 'Inter', family: "'Inter Variable', sans-serif" },
    ])
  })

  it('maps each title font to its face name and back', () => {
    expect(faces.faceName('serif')).toBe('Lora')
    expect(faces.faceName('serif-italic')).toBe('Lora Italic')
    expect(faces.faceName('sans')).toBe('Inter')
    for (const font of ['serif', 'serif-italic', 'sans'] as const) {
      expect(faces.titleFontOf(faces.faceName(font))).toBe(font)
    }
    expect(faces.titleFontOf('Fraunces')).toBeUndefined()
  })

  it('turns a pick into the title font op, and a name the book does not offer into none', () => {
    expect(faces.fontOps('Inter')).toEqual([
      { type: 'setCoverStyle', patch: { titleFont: 'sans' } },
    ])
    expect(faces.fontOps('Fraunces')).toEqual([])
  })

  it('puts the title face in this book, and the faces of its text frames (a photo frame sets none)', () => {
    expect(inBook(withText())).toEqual(['Lora Italic'])
    expect(inBook(withText('caption'))).toEqual(['Lora Italic', 'Inter'])
    expect(inBook(withText('title', 'body'))).toEqual([
      'Lora',
      'Lora Italic',
      'Inter',
    ])
    expect(
      inBook(
        applyBookOp(withText('caption'), {
          type: 'setCoverStyle',
          patch: { titleFont: 'sans' },
        }),
      ),
    ).toEqual(['Inter'])
  })

  it('leaves the other faces as they are', () => {
    expect(faces.facesOf(withText())[0]).toBe(faces.FACES[0])
  })

  it('falls back to Lora Italic', () => {
    expect(faces.FALLBACK_FACE).toBe('Lora Italic')
  })
})
