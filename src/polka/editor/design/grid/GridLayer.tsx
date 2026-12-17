import { useSyncExternalStore } from 'react'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { GridUnder } from '../../../kitDesign'
import './grid.css'
import { gridLayout } from './gridValues'

const readBook = () => getBookStoreSnapshot().book

/**
 * The layout grid under the photos (Spec rd-prod-w3 §8 P24a): the kit's `GridUnder` drawn from the engine's resolved
 * grid of `spreadId`, at the spread's millimetres; laid in `Paper`'s `under`, so it covers the page colour and every
 * frame covers it. A single page shows its own half of the pair's grid (the inside margin at the spine).
 */
export function GridLayer({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const layout = gridLayout(book, spreadId)
  if (layout === null) return null
  const grid = <GridUnder grid={layout.grid} spreadMm={layout.spreadMm} />
  if (layout.half === null) return grid
  return (
    <div className="po-grid-page">
      <div className="po-grid-pair" data-half={layout.half}>
        {grid}
      </div>
    </div>
  )
}
