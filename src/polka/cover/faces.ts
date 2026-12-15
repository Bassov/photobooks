import type { Book, BookOp } from '../../core'
import type { CoverFont } from '../kitCover'

/** The cover's title font as the book stores it. */
export type TitleFont = Book['cover']['style']['titleFont']

/** The book's three title faces (Designer Spec rd-prod-w5 §5 P34a, D9): Lora and Inter with their Cyrillic files,
 *  as the kit's Title font list offers them, in this order. */
export const FACES: readonly CoverFont[] = [
  { name: 'Lora', family: "'Lora Variable', serif" },
  { name: 'Lora Italic', family: "'Lora Variable', serif", italic: true },
  { name: 'Inter', family: "'Inter Variable', sans-serif" },
]

const NAME_OF: Readonly<Record<TitleFont, string>> = {
  serif: 'Lora',
  'serif-italic': 'Lora Italic',
  sans: 'Inter',
}

/** A title font's face name in the kit's list. */
export const faceName = (font: TitleFont): string => NAME_OF[font]

/** The title font a face name of the list stands for; none for a name the book does not offer. */
export function titleFontOf(name: string): TitleFont | undefined {
  const fonts = Object.keys(NAME_OF) as TitleFont[]
  return fonts.find((font) => NAME_OF[font] === name)
}

/** The ops of a pick in the Title font list: the book's title font (one step); none for a name it does not offer. */
export function fontOps(name: string): BookOp[] {
  const titleFont = titleFontOf(name)
  return titleFont === undefined
    ? []
    : [{ type: 'setCoverStyle', patch: { titleFont } }]
}

/** The face a title sentence falls back to (D9): the book's first serif in italic. */
export const FALLBACK_FACE = 'Lora Italic'

/** The faces the book's text frames set (the core's text styles: a title in Lora, a caption or body in Inter). */
function frameFaces(book: Book): Set<string> {
  const names = new Set<string>()
  for (const spread of book.spreads) {
    for (const frame of spread.frames) {
      if (frame.kind !== 'text') continue
      names.add(frame.styleId === 'title' ? 'Lora' : 'Inter')
    }
  }
  return names
}

/** The list's faces for this book: `In this book` the title's face and the faces its text frames use, the others
 *  under `More fonts`. */
export function facesOf(book: Book): CoverFont[] {
  const used = frameFaces(book)
  used.add(faceName(book.cover.style.titleFont))
  return FACES.map((face) =>
    used.has(face.name) ? { ...face, inBook: true } : face,
  )
}
