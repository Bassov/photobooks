import type { SitePageInput } from '../site/siteInput'
import { mountSite } from './mountSite'

/** The page's data (`#site-data`, JSON as `site.html` reads it); `null` on a page without it. */
function readSiteData(doc: Document): SitePageInput | null {
  const text = doc.getElementById('site-data')?.textContent ?? ''
  return text === '' ? null : (JSON.parse(text) as SitePageInput)
}

/**
 * A page without data (`shelf.html` alone) is the sample, as `site.html` alone is: `?books=<n>` the first n of the
 * kit's sample sets, else the product's sample site.
 */
async function sampleInput(
  search: string,
  origin: string,
): Promise<SitePageInput> {
  const books = new URLSearchParams(search).get('books')
  if (books !== null) {
    const { sampleShelf } = await import('./model/sampleShelf')
    return sampleShelf(Number(books), origin)
  }
  const { sampleSiteInput } = await import('../site/sampleSite')
  return sampleSiteInput(search)
}

/** Reads the page's data and mounts the site in `#site-root`. */
async function startShelf(
  doc: Document,
  { search, origin }: Pick<Location, 'search' | 'origin'>,
): Promise<void> {
  const host = doc.getElementById('site-root')
  if (host === null) return
  const input = readSiteData(doc) ?? (await sampleInput(search, origin))
  mountSite(host, input)
}

void startShelf(document, window.location)
