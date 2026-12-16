import { describe, expect, it } from 'vitest'
import { NO_BOOKS, NO_SCRIPT, NO_SCRIPT_BOOK } from '../shelf/kit'
import { sampleShelf } from '../shelf/model/sampleShelf'
import { siteDataJson } from './pageHead'
import { renderSitePage } from './renderSitePage'
import { sampleSiteInput } from './sampleSite'
import type { SiteCatalogBook, SitePageInput } from './siteInput'

const ASSETS = { css: ['../../viewer/site.css'], js: '../../viewer/site.js' }
const MADE_WITH = 'https://polka.example'

type BookInput = Extract<SitePageInput, { kind: 'book' }>
type CatalogInput = Extract<SitePageInput, { kind: 'catalog' }>

function bookInput(patch: Partial<BookInput> = {}): BookInput {
  const input = sampleSiteInput('?book=sea')
  if (input.kind !== 'book') throw new Error('sample book missing')
  return { ...input, ...patch }
}

function catalogInput(patch: Partial<CatalogInput> = {}): CatalogInput {
  const input = sampleSiteInput('')
  if (input.kind !== 'catalog') throw new Error('sample catalog missing')
  return { ...input, ...patch }
}

/** The shelf's sample books (`shelf.html?books=<n>`), `n` of them. */
function shelfOf(n: number): CatalogInput {
  const input = sampleShelf(n, MADE_WITH)
  if (input.kind !== 'catalog') throw new Error('sample shelf missing')
  return input
}

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

function parse(html: string): Document {
  // parsed without the stylesheets: happy-dom would try to fetch them
  return new DOMParser().parseFromString(
    html.replace(/<link rel="stylesheet"[^>]*>/g, ''),
    'text/html',
  )
}

/** The `<noscript>`'s markup, as a browser without scripts reads it. */
function noScriptOf(html: string): string {
  const open = html.indexOf('<noscript>')
  const close = html.lastIndexOf('</noscript>')
  expect(open).toBeGreaterThan(html.indexOf('</div>'))
  return html.slice(open + '<noscript>'.length, close)
}

function noScriptDoc(html: string): Document {
  return parse(`<!doctype html><body>${noScriptOf(html)}`)
}

const texts = (doc: Document, selector: string) =>
  [...doc.querySelectorAll(selector)].map((el) => el.textContent)

describe('renderSitePage', () => {
  it('writes the catalog and a book page byte-identically every time', () => {
    const write = () => [
      renderSitePage(catalogInput(), ASSETS),
      renderSitePage(bookInput(), ASSETS),
    ]

    const first = write()

    expect(write()).toStrictEqual(first)
    expect(first[0]).toMatchSnapshot('catalog')
    expect(first[1]).toMatchSnapshot('book')
  })

  it('writes the head: title, description, og, assets; no canonical without a site URL', () => {
    const html = renderSitePage(bookInput({ ogImage: '../../a.jpg' }), ASSETS)
    const doc = parse(html)

    expect(doc.title).toBe('Sea · Sample photobooks')
    expect(doc.documentElement.lang).toBe('en')
    const meta = (name: string) =>
      doc
        .querySelector(`meta[name="${name}"], meta[property="${name}"]`)
        ?.getAttribute('content')
    expect(meta('description')).toBe('by A. Photographer · 6 pages')
    expect(meta('theme-color')).toBe('#f4f3f0')
    expect(meta('og:title')).toBe('Sea')
    expect(meta('og:type')).toBe('book')
    expect(meta('og:image')).toBe('../../a.jpg')
    expect(doc.querySelector('meta[charset]')?.getAttribute('charset')).toBe(
      'utf-8',
    )
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull()
    expect(html).toContain(
      '<link rel="stylesheet" href="../../viewer/site.css"/>',
    )
    expect(
      doc.querySelector('script[type="module"]')?.getAttribute('src'),
    ).toBe('../../viewer/site.js')
  })

  it("writes the tab's icons, then each font preload, then the stylesheets", () => {
    const html = renderSitePage(bookInput(), {
      ...ASSETS,
      css: ['../../viewer/fonts/fonts.css', ...ASSETS.css],
      preload: ['../../viewer/fonts/a.woff2', '../../viewer/fonts/b.woff2'],
      icons: [
        { rel: 'icon', href: '../../favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '../../favicon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '../../apple-touch-icon.png' },
      ],
    })

    const head = html.slice(0, html.indexOf('</head>'))
    expect([...head.matchAll(/<link [^>]*>/g)].map(([link]) => link)).toEqual([
      '<link rel="icon" href="../../favicon.ico" sizes="48x48"/>',
      '<link rel="icon" href="../../favicon.svg" type="image/svg+xml"/>',
      '<link rel="apple-touch-icon" href="../../apple-touch-icon.png"/>',
      '<link rel="preload" href="../../viewer/fonts/a.woff2" as="font" type="font/woff2" crossorigin=""/>',
      '<link rel="preload" href="../../viewer/fonts/b.woff2" as="font" type="font/woff2" crossorigin=""/>',
      '<link rel="stylesheet" href="../../viewer/fonts/fonts.css"/>',
      '<link rel="stylesheet" href="../../viewer/site.css"/>',
    ])
  })

  it('makes the canonical and og:image absolute with a site URL, and none for an empty one', () => {
    const input = bookInput({
      site: { title: 'Alex', url: 'https://alex.example' },
      path: 'books/abc/',
      ogImage: '../../assets/c.jpg',
    })
    const doc = parse(renderSitePage(input, { css: [] }))
    const empty = parse(
      renderSitePage(bookInput({ site: { title: 'A', url: '' } }), { css: [] }),
    )

    expect(
      doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
    ).toBe('https://alex.example/books/abc/')
    expect(
      doc.querySelector('meta[property="og:image"]')?.getAttribute('content'),
    ).toBe('https://alex.example/assets/c.jpg')
    expect(doc.querySelector('script[type="module"]')).toBeNull()
    expect(empty.querySelector('link[rel="canonical"]')).toBeNull()
    expect(empty.querySelector('meta[property="og:image"]')).toBeNull()
  })

  it('writes the catalog head as a website, and the home description from the author without an intro', () => {
    const doc = parse(renderSitePage(catalogInput(), { css: [] }))
    const plain = parse(
      renderSitePage(catalogInput({ site: { title: '', author: 'Alex' } }), {
        css: [],
      }),
    )
    const meta = (d: Document, name: string) =>
      d
        .querySelector(`meta[name="${name}"], meta[property="${name}"]`)
        ?.getAttribute('content')

    expect(doc.title).toBe('Sample photobooks')
    expect(meta(doc, 'og:type')).toBe('website')
    expect(meta(doc, 'description')).toBe(
      'Travel books from three summers, printed and bound by hand.',
    )
    expect(plain.title).toBe('Polka')
    expect(meta(plain, 'description')).toBe('Books by Alex.')
  })

  it("puts the kit's shelf markup in the site's root and the data after the no-script page", () => {
    const html = renderSitePage(shelfOf(8), ASSETS)
    const doc = parse(html)
    const root = doc.getElementById('site-root')

    expect(root?.className).toBe('pk-site')
    expect(root?.querySelector('.ps-app .ps-who-name')?.textContent).toBe(
      'Nora Vale',
    )
    expect(root?.querySelector('.ps-make')?.getAttribute('href')).toBe(
      MADE_WITH,
    )
    expect(html.indexOf('</noscript>')).toBeLessThan(
      html.indexOf('id="site-data"'),
    )
    expect(doc.body.lastElementChild?.id).toBe('site-data')
    // the old list is gone
    expect(html).not.toContain('ss-noscript')
    expect(html).not.toContain('site-noscript')
  })

  it("writes the shelf's books under the line in the catalog's order, linked to their pages", () => {
    const html = renderSitePage(catalogInput(), ASSETS)
    const doc = noScriptDoc(html)
    const root = doc.body.firstElementChild

    expect(root?.className).toBe('pk-site is-doc')
    expect(
      root?.querySelector('.ps-app.is-doc .ps-who-name')?.textContent,
    ).toBe('A. Photographer')
    expect(texts(doc, '.ps-ns-line')).toEqual([NO_SCRIPT])
    const list = doc.querySelector('ol.ps-ns-list')
    expect(list?.getAttribute('aria-label')).toBe('Books')
    expect(list?.classList.contains('is-long')).toBe(false)
    expect(texts(doc, '.ps-ns-list a')).toEqual(['Alps', 'Sea', 'Lake'])
    expect(texts(doc, '.ps-ns-y')).toEqual(['2024', '2023', '2025'])
    expect(
      [...doc.querySelectorAll('.ps-ns-list a')].map((a) =>
        a.getAttribute('href'),
      ),
    ).toEqual([
      './site.html?book=alps',
      './site.html?book=sea',
      './site.html?book=lake',
    ])
    // ticks: the cloth, by the page's height against the tallest (Alps, 23 cm)
    expect(
      [...doc.querySelectorAll('.ps-ns-tick rect')].map((r) => [
        r.getAttribute('height'),
        r.getAttribute('fill'),
      ]),
    ).toEqual([
      ['18', '#3e3c3b'],
      ['16', '#3e3c3b'],
      ['16', '#c9c2b4'],
    ])
    // no `Make your own` without the app's public origin
    expect(doc.querySelector('.ps-make')).toBeNull()
    expect(doc.querySelector('.ps-foot .ps-made')).not.toBeNull()
  })

  it('writes the no-script page on an empty shelf: the one line, no list', () => {
    const doc = noScriptDoc(
      renderSitePage(catalogInput({ books: [] }), { css: [] }),
    )

    expect(texts(doc, '.ps-ns > *')).toEqual([NO_BOOKS])
    expect(doc.querySelector('.ps-ns p')?.className).toBe('ps-ns-line')
    expect(doc.querySelector('ol')).toBeNull()
  })

  it('makes the list long from 20 books', () => {
    const long = (n: number) =>
      noScriptDoc(renderSitePage(shelfOf(n), { css: [] })).querySelector(
        'ol.ps-ns-list',
      )

    expect(long(19)?.classList.contains('is-long')).toBe(false)
    expect(long(20)?.classList.contains('is-long')).toBe(true)
    expect(long(20)?.children).toHaveLength(20)
    expect(
      noScriptDoc(renderSitePage(shelfOf(8), { css: [] }))
        .querySelector('.ps-make')
        ?.getAttribute('href'),
    ).toBe(MADE_WITH)
  })

  it("writes a book's own page: its title, the label's facts, the line and the way back to the shelf", () => {
    const html = renderSitePage(
      bookInput({ catalogHref: '../../index.html' }),
      ASSETS,
    )
    const doc = noScriptDoc(html)

    expect(texts(doc, '.ps-ns-title')).toEqual(['Sea'])
    expect(texts(doc, '.ps-label-meta span')).toEqual([
      '2023',
      '28 × 21 cm',
      '6 pages',
    ])
    expect(texts(doc, '.ps-ns-line')).toEqual([NO_SCRIPT_BOOK])
    const back = doc.querySelector('a.ps-ns-back')
    expect(back?.textContent).toBe('Shelf')
    expect(back?.getAttribute('href')).toBe('./../../index.html')
    expect(doc.querySelector('ol')).toBeNull()
  })

  it('escapes titles and addresses, and a cloth that is not a hex colour paints the ink', () => {
    const title = '</noscript><script>x</script>"&'
    const entry: SiteCatalogBook = {
      ...need(catalogInput().books[0]),
      title,
      href: 'books/a"b/',
      spine: { cloth: 'red;x', ink: '#fff', text: 'x' },
    }
    const html = renderSitePage(catalogInput({ books: [entry] }), ASSETS)
    const markup = noScriptOf(html)
    const doc = noScriptDoc(html)

    expect(markup).not.toContain('style=')
    expect(markup).not.toContain('<script')
    expect(markup).not.toContain('</noscript')
    expect(markup).toContain(
      '&lt;/noscript&gt;&lt;script&gt;x&lt;/script&gt;&quot;&amp;',
    )
    expect(doc.querySelector('.ps-ns-list a')?.textContent).toBe(title)
    expect(doc.querySelector('.ps-ns-list a')?.getAttribute('href')).toBe(
      './books/ab/',
    )
    expect(doc.querySelector('.ps-ns-tick rect')?.getAttribute('fill')).toBe(
      'currentColor',
    )
    // the page has one script of data and nothing else to run
    expect(html.match(/<script/g)).toHaveLength(2)
    expect(parse(html).querySelectorAll('script:not([src])')).toHaveLength(1)
  })

  it('escapes `<` in #site-data and the head, so a title never closes either', () => {
    const book = bookInput().book
    const input = bookInput({
      book: { ...book, title: `</title><script>alert('1')</script>` },
    })

    const html = renderSitePage(input, { css: [] })

    expect(siteDataJson(input)).not.toContain('<')
    expect(html.match(/<script/g)).toHaveLength(1)
    const doc = parse(html)
    expect(doc.title).toBe(
      `</title><script>alert('1')</script> · Sample photobooks`,
    )
    const data = doc.getElementById('site-data')?.textContent ?? ''
    expect((JSON.parse(data) as SitePageInput).kind).toBe('book')
  })
})
