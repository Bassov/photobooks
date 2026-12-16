import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { pageHeadOf, siteDataJson } from './pageHead'
import { SiteApp } from './SiteApp'
import type { SitePageAssets, SitePageInput } from './siteInput'
import { SITE_THEME } from './siteModel'
import { pageHref } from './siteUrl'

/**
 * The old site's page (until rd-prod-w8 P49b swaps the exported viewer for the shelf's): head, viewer assets, the
 * prerendered `SiteApp` markup the old entry hydrates, then `#site-data`. One complete, deterministic page. The new
 * page is `renderSitePage`; this one leaves with the old site (P49c).
 */
export function renderOldSitePage(
  input: SitePageInput,
  assets: SitePageAssets,
): string {
  const head = pageHeadOf(input)
  const app = renderToString(<SiteApp input={input} />)
  const document = renderToStaticMarkup(
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={SITE_THEME} />
        <title>{head.title}</title>
        <meta name="description" content={head.description} />
        <meta property="og:title" content={head.ogTitle} />
        <meta
          property="og:type"
          content={input.kind === 'catalog' ? 'website' : 'book'}
        />
        {head.ogImage === undefined ? null : (
          <meta property="og:image" content={head.ogImage} />
        )}
        {head.canonical === undefined ? null : (
          <link rel="canonical" href={head.canonical} />
        )}
        {(assets.preload ?? []).map((href) => (
          <link
            key={href}
            rel="preload"
            href={href}
            as="font"
            type="font/woff2"
            crossOrigin=""
          />
        ))}
        {assets.css.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {assets.js === undefined ? null : (
          <script type="module" src={assets.js} />
        )}
      </head>
      <body>
        <div
          id="site-root"
          className="site"
          dangerouslySetInnerHTML={{ __html: app }}
        />
        {input.kind === 'catalog' && input.books.length > 0 ? (
          // the case waits for the client layout (D42): without scripts, plain links
          <noscript>
            <ul className="ss-noscript" data-testid="site-noscript">
              {input.books.map((b) => (
                <li key={b.id}>
                  <a href={pageHref(b.href)}>{b.title}</a>
                </li>
              ))}
            </ul>
          </noscript>
        ) : null}
        <script
          type="application/json"
          id="site-data"
          dangerouslySetInnerHTML={{ __html: siteDataJson(input) }}
        />
      </body>
    </html>,
  )
  return `<!doctype html>${document}`
}
