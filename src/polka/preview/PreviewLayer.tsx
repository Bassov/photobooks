import { lazy, Suspense, useEffect, useState } from 'react'
import { PreviewChunkBoundary } from './PreviewChunkBoundary'
import { closePreview, holdLayer, usePreview } from './previewStore'

// The site's modules (the book object, the engine, the reader) load with the first Preview: the editor's chunk
// does not grow.
const PreviewOpen = lazy(() => import('./PreviewOpen'))

/**
 * The Preview of the live book over the editor (Designer Spec rd-prod-w8 §9 P50a): nothing while closed; open, the
 * kit's `Preview` with the book in the hand, fading out when it closes. The editor stays mounted under it.
 */
export function PreviewLayer() {
  const { open, opener } = usePreview()
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  useEffect(holdLayer, [])
  if (!shown) return null
  const hide = () => {
    setShown(false)
  }
  return (
    <PreviewChunkBoundary
      onFailed={() => {
        closePreview()
        hide()
      }}
    >
      <Suspense fallback={null}>
        <PreviewOpen leaving={!open} opener={opener} onLeft={hide} />
      </Suspense>
    </PreviewChunkBoundary>
  )
}
