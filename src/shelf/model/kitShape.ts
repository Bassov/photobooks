/**
 * The kit shelf's data as `mountShelf` reads it (`uikit/src/shelf/site/engine.ts`
 * `Book`, `Photo`, `Spread`, `Cover`; `shelf.ts` `ShelfOwner`, `ShelfOptions`),
 * written out by shape: the site's model imports nothing from the kit
 * (the door `src/shelf/kit.ts` opens runtime modules only). `shelfData.test.ts`
 * mounts these values through the kit's own `mountShelf`.
 */

export type Format = 'landscape' | 'square' | 'portrait'
export type KitCoverDesign = 'A' | 'B' | 'C' | 'D'
export type PhotoSize = 160 | 640 | 1600 | 3840

interface Point {
  x: number
  y: number
}

export interface Photo {
  id: string
  ratio: number
  src: Partial<Record<PhotoSize, string>>
  dominant: string
  palette: string[]
  focus: Point
}

export type PhotosById = Record<string, Photo>

/** A product spread as the reader waits for it: its id and its photos only. */
export interface Spread {
  id: string
  layout: string
  label: string
  cls: 'bleed' | 'airy' | 'pair' | 'dense'
  photoIds: (string | null)[]
  slots: never[]
  ground?: string
}

export interface Cover {
  design: KitCoverDesign
  photoId: string
  title: string
  year: number | string
  color: string
  ink: string
  titleAt: 'top' | 'low'
  scrim: boolean
  onPhoto: 'white' | 'ink'
  onSpine: 'white' | 'ink'
  wash: string
  /** The front photo's crop (zoom in %, move in fractions of its place, quarter turns); none: as placed. */
  crop?: { zoom: number; x: number; y: number; turn: number }
  /** The book's Title font for the front title; none: the design's own face. */
  titleFont?: KitTitleFont
}

export type KitTitleFont = 'serif' | 'serif-italic' | 'sans'

interface BookPhoto {
  ratio: number
  focus: Point
  span: boolean | undefined
}

export interface Book {
  slug: string
  title: string
  year: number | string
  note: string
  format: Format
  page: { w: number; h: number }
  seed: number
  captions: Record<string, string>
  photos: Record<string, BookPhoto>
  spreads: Spread[]
  nextSpread: number
  cover: Cover
  color: string
  ink: string
  pageCount: number
  /** Views (title, spreads, end) while `spreads` is still empty: the book is not opened yet. */
  views: number
  /** First and last spread are single pages (`src/core/pages.ts` `pageLabel` / `pagesOf`): the kit numbers them so. */
  singleEnds: true
}

export interface ShelfOwner {
  name: string
  line: string
}
