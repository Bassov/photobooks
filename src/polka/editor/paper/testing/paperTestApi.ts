import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { loadPaperTestBook } from './paperTestBook.test-helpers'
import { PaperTestPage, type PaperTestView } from './PaperTestPage'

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

declare global {
  interface Window {
    __polkaPaper?: { show: (view?: PaperTestView) => Promise<void> }
  }
}

// e2e seam for the paper (`e2e/polka-paper.spec.ts`): test builds import
// this module (`mountPolka.tsx`) and the import sets it.
window.__polkaPaper = { show }
