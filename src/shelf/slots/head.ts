import { bookPageTitle, siteTitle } from '../../site/siteModel'
import type { Slot } from './context'

/** The book a reader holds open: the shelf's book in hand (its label), while the site's `.ps-app` is reading. */
function openTitle(host: HTMLElement): string | null {
  const app = host.querySelector('.ps-app')
  if (app?.classList.contains('is-reading') !== true) return null
  return app.querySelector('.ps-label-title')?.textContent ?? null
}

/**
 * The page's head while the site runs (rd-prod-w8 §6 P47b): the rest of it is written with the page
 * (`renderSitePage`), and its written shelf markup leaves the root to the mounted one. While a book is open the tab reads that book page's title; back on the shelf, the home's. The
 * page's own title stands until the first open or close.
 */
export const headSlot: Slot<void> = ({ doc, host, input }) => {
  // The written page's shelf markup (`renderSitePage`) held the page's boxes until now; the kit's `mountShelf`
  // appends its own `.ps-app` (it does not adopt one) in this same task, so the written one gives way first.
  for (const written of host.querySelectorAll(':scope > .ps-app'))
    written.remove()
  const view = doc.defaultView
  if (view === null) return
  // no book is open before the shelf mounts
  let shown: string | null = null
  const look = () => {
    const open = openTitle(host)
    if (open === shown) return
    shown = open
    doc.title =
      open === null
        ? siteTitle(input.site.title)
        : bookPageTitle(open, input.site.title)
  }
  // the reader marks `.ps-app` and the next book changes the label: class and text changes, nothing of the scene
  new view.MutationObserver(look).observe(host, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['class'],
  })
}
