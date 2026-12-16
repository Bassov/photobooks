import { pagesOf } from '../core/pages'
import { displayBookTitle } from '../project/bookTitle'
import type { SitePageInput } from './siteInput'
import {
  bookMeta,
  bookPageTitle,
  homeHead,
  homeLead,
  siteTitle,
} from './siteModel'
import { sitePageUrl } from './siteUrl'

/** Same value with object keys in code-unit order at every depth. */
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, sortKeys(record[key])]),
    )
  }
  return value
}

/** `#site-data` text: sorted keys, `<` escaped so it never closes the script. */
export function siteDataJson(input: SitePageInput): string {
  return JSON.stringify(sortKeys(input)).replace(/</g, '\\u003c')
}

/** What a site page's `<head>` says, whichever writer writes it. */
export interface PageHead {
  title: string
  ogTitle: string
  description: string
  /** Absolute, from `site.url`; absent without one. */
  canonical: string | undefined
  /** Absolute with `site.url`, else page-relative; absent without a share image. */
  ogImage: string | undefined
}

/** The head of a catalog or a book page: the book's title and facts on a book's page, the home's otherwise. */
export function pageHeadOf(input: SitePageInput): PageHead {
  const site = siteTitle(input.site.title)
  const canonical = sitePageUrl(input.site.url, input.path)
  const ogImage =
    input.ogImage === undefined || canonical === undefined
      ? input.ogImage
      : new URL(input.ogImage, canonical).href
  if (input.kind === 'catalog') {
    return {
      title: site,
      ogTitle: site,
      description: homeLead(input.site) ?? homeHead(input.site),
      canonical,
      ogImage,
    }
  }
  const book = displayBookTitle(input.book.title)
  return {
    title: bookPageTitle(book, input.site.title),
    ogTitle: book,
    description: bookMeta(
      input.site.author,
      pagesOf(input.book.spreads.length),
    ),
    canonical,
    ogImage,
  }
}
