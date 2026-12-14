import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { PaperTestPage, type PaperTestView } from './PaperTestPage'
import { loadPaperTestBook } from './paperTestBook'

let root: Root | null = null

/** Loads the test book into the store and draws the old and new papers. */
async function show(view: PaperTestView = 'all'): Promise<void> {
  await loadPaperTestBook()
  root?.unmount()
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  root.render(createElement(PaperTestPage, { view }))
}

/** e2e seam for the paper (`e2e/polka-paper.spec.ts`), test builds only. */
export function exposePaperTestApi(win: Window): void {
  win.__polkaPaper = { show }
}

declare global {
  interface Window {
    __polkaPaper?: { show: (view?: PaperTestView) => Promise<void> }
  }
}
