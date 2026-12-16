import { noScriptMarkup, pageMarkup, type NoScriptOptions } from '../shelf/kit'
import { bookOf } from '../shelf/model/bookOf'
import { makeHrefOf, ownerOf } from '../shelf/model/owner'
import { pageHeadOf, siteDataJson } from './pageHead'
import type { SiteIconLink, SitePageAssets, SitePageInput } from './siteInput'
import { SITE_THEME } from './siteModel'
import { pageHref } from './siteUrl'

const ESCAPED: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
}

/** Text and attribute values of the head, escaped as React's server markup escaped them. */
const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPED[c] ?? c)

/** One element of the head: its attributes in the order given, each value escaped. */
function tag(name: string, attrs: Readonly<Record<string, string>>): string {
  const written = Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${esc(value)}"`)
    .join('')
  return `<${name}${written}/>`
}

const icon = ({ rel, href, type, sizes }: SiteIconLink) =>
  tag('link', {
    rel,
    href,
    ...(type === undefined ? {} : { type }),
    ...(sizes === undefined ? {} : { sizes }),
  })

function head(input: SitePageInput, assets: SitePageAssets): string {
  const h = pageHeadOf(input)
  return [
    tag('meta', { charset: 'utf-8' }),
    tag('meta', {
      name: 'viewport',
      content: 'width=device-width, initial-scale=1',
    }),
    tag('meta', { name: 'theme-color', content: SITE_THEME }),
    `<title>${esc(h.title)}</title>`,
    tag('meta', { name: 'description', content: h.description }),
    tag('meta', { property: 'og:title', content: h.ogTitle }),
    tag('meta', {
      property: 'og:type',
      content: input.kind === 'catalog' ? 'website' : 'book',
    }),
    h.ogImage === undefined
      ? ''
      : tag('meta', { property: 'og:image', content: h.ogImage }),
    h.canonical === undefined
      ? ''
      : tag('link', { rel: 'canonical', href: h.canonical }),
    ...(assets.icons ?? []).map(icon),
    ...(assets.preload ?? []).map((href) =>
      tag('link', {
        rel: 'preload',
        href,
        as: 'font',
        type: 'font/woff2',
        crossorigin: '',
      }),
    ),
    ...assets.css.map((href) => tag('link', { rel: 'stylesheet', href })),
    assets.js === undefined
      ? ''
      : `<script type="module" src="${esc(assets.js)}"></script>`,
  ].join('')
}

/**
 * The no-script page's block (rd-prod-w8-1 §4): a book's own address shows that book and the way back to the
 * shelf; the shelf's address lists its books in the catalog's order (or says it has none).
 */
function noScriptOf(
  input: SitePageInput,
  makeHref: string | null,
): NoScriptOptions {
  if (input.kind === 'book') {
    return {
      makeHref,
      book: {
        ...bookOf(input.entry),
        shelfHref: pageHref(input.catalogHref),
      },
    }
  }
  return {
    makeHref,
    books: input.books.map((entry) => {
      const { title, year, color, page } = bookOf(entry)
      return { title, year, color, page, href: pageHref(entry.href) }
    }),
  }
}

/**
 * One complete, deterministic site page as a string, with no DOM and no React (rd-prod-w8 §6 P47b, rd-prod-w8-1
 * §4): the head; the site's root holding the kit's shelf markup the viewer starts from; on every page a
 * `<noscript>` with the kit's no-script page in a root of its own; then `#site-data`.
 */
export function renderSitePage(
  input: SitePageInput,
  assets: SitePageAssets,
): string {
  const owner = ownerOf(input.site)
  const makeHref = makeHrefOf(input.site.madeWith ?? '')
  const noScript = noScriptMarkup(owner, noScriptOf(input, makeHref))
  return [
    '<!doctype html><html lang="en"><head>',
    head(input, assets),
    '</head><body>',
    `<div id="site-root" class="pk-site">${pageMarkup(owner, { makeHref })}</div>`,
    `<noscript><div class="pk-site is-doc">${noScript}</div></noscript>`,
    `<script type="application/json" id="site-data">${siteDataJson(input)}</script>`,
    '</body></html>',
  ].join('')
}
