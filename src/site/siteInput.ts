import type { Book, CoverDesign, CoverStyle } from '../core'
import type { CoverCropMove } from '../core/pdf/pdfGeometry'
import type { BookObjectFmt } from '../render/bookObjectLayout'

/** Site settings shown on every page. */
export interface SiteMeta {
  title: string
  author?: string
  /** `https://…`, no trailing slash; absent → no canonical / absolute URLs. */
  url?: string
  /** Home lead (D37); absent → `Books by {author}.`. */
  intro?: string
  /**
   * The origin of the app that wrote the site (`Made with Polka`); absent on
   * `localhost`, in sites written before it and when the origin is unknown.
   */
  madeWith?: string
}

/** One photo: page-relative `src` + `srcset` (`a.webp 480w, …`) and its size. */
export interface ImageRef {
  src: string
  srcset: string
  w: number
  h: number
}

/** The physical book the site shows (D38), from the published revision. */
export interface SiteBookFacts {
  /** UTC year of publishing. */
  year: number
  trimMm: { w: number; h: number }
  pageCount: number
  spine: { cloth: string; ink: string; text: string }
  /** The cover's Title font (D38: the front title face); absent in older exports. */
  titleFont?: CoverStyle['titleFont']
  paper: string
  endpaper: string
  /** The cover's design (`designOf` the book); absent in sites written before it. */
  design?: CoverDesign
  /** The front photo's crop (`coverCropOf`: zoom in %, move, quarter turns); absent as placed and in older sites. */
  coverCrop?: CoverCropMove
}

export interface SiteCatalogBook extends SiteBookFacts {
  id: string
  /** Page-relative link to the book page. */
  href: string
  title: string
  pages: number
  fmt: BookObjectFmt
  cover: ImageRef | null
  ink: string
  place: 'top' | 'bottom'
}

/** Site-root relative directory of the page (`''`, `books/<key>/`). */
type PagePath = string

export type SitePageInput =
  | {
      kind: 'catalog'
      site: SiteMeta
      path: PagePath
      books: SiteCatalogBook[]
      /** Page-relative share image (first cover). */
      ogImage?: string
    }
  | {
      kind: 'book'
      site: SiteMeta
      path: PagePath
      /** Page-relative link back to the catalog. */
      catalogHref: string
      /** Frozen published revision; asset records carry nothing but their ids. */
      book: Book
      images: Record<string, ImageRef>
      ogImage?: string
      /** The book as the home shows it (title, year, size, cloth). */
      entry: SiteCatalogBook
    }

/** `books/<key>/book.json` (D41): the book page input, read by the home. */
export type SiteBookData = Extract<SitePageInput, { kind: 'book' }>

/** One `<link>` of the tab's icon; `href` page-relative. */
export interface SiteIconLink {
  rel: 'icon' | 'apple-touch-icon'
  href: string
  type?: string
  sizes?: string
}

/** Page-relative stylesheet, viewer entry, font preload and tab icon URLs. */
export interface SitePageAssets {
  css: readonly string[]
  js?: string
  preload?: readonly string[]
  /** The tab's icon links, in `index.html`'s order; absent when the bundle has none. */
  icons?: readonly SiteIconLink[]
}
