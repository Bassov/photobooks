import { SeveralPanel } from '../SeveralPanel'
import { layersWordOf, stackEnds } from '../frameValues'
import { usePickedFrames } from '../usePicked'

// TEST_FIXTURES_FLAG, the literal check so the deploy build carries no seam
if (import.meta.env.VITE_TEST_FIXTURES === '1') {
  void import('../testing/panelTestApi')
}

/** Several frames' Align, Distribute and Order (Spec rd-prod-w3 §9 P25b). */
export function Several() {
  const found = usePickedFrames()
  if (found === null) return null
  const { book, spread, frames } = found
  const ids = frames.map((f) => f.id)
  return (
    <SeveralPanel
      spreadId={spread.id}
      frames={frames}
      layers={layersWordOf(spread, ids)}
      {...stackEnds(book, spread.id, ids)}
    />
  )
}
