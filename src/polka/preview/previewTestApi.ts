import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { PreviewLayer } from './PreviewLayer'
import {
  closePreview,
  getPreview,
  openPreview,
  previewLayerMounted,
} from './previewStore'

let root: Root | null = null

/** Opens the Preview; with no layer mounted yet (the editor's comes with P50b) one of its own first. */
function open(): void {
  if (!previewLayerMounted() && root === null) {
    const host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    root.render(createElement(PreviewLayer))
  }
  openPreview()
}

/** Whether the Preview is open. */
function isOpen(): boolean {
  return getPreview().open
}

export interface PolkaPreviewApi {
  open: () => void
  close: () => void
  isOpen: () => boolean
}

declare global {
  interface Window {
    __polkaPreview?: PolkaPreviewApi
  }
}

// e2e seam for the Preview (`e2e/polka-preview.spec.ts`): test builds import this module (`mountPolka.tsx`) and the
// import sets it.
window.__polkaPreview = { open, close: closePreview, isOpen }
