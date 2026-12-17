import { useState, useSyncExternalStore } from 'react'
import type { BookOp } from '../../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { BACKGROUNDS, BackgroundSection, GridSection } from '../../../kitDesign'
import { Master } from '../panel/slots/Master'
import './grid.css'
import {
  backgroundOp,
  sameOp,
  sourceOp,
  spreadGridPanel,
  valueOp,
} from './gridValues'

const readBook = () => getBookStoreSnapshot().book

function run(op: BookOp | null): void {
  if (op !== null) dispatchBookOp(op)
}

/**
 * The Spread panel with nothing picked (Spec rd-prod-w3 §8 P24a, §9 I1): the kit's `GridSection` over the engine's
 * grid of `spreadId` (`From master` / `Custom`; with no master the kit's own form over the book's numbers) and its
 * `BackgroundSection`. Each committed number, source, `Same on all sides` and swatch is one op. Keyed by the spread:
 * `Same on all sides` is the panel's, starting on when the four margins are one number.
 */
export function SpreadPanel({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const panel = spreadGridPanel(book, spreadId)
  const [same, setSame] = useState(panel?.equalMargins ?? false)
  if (panel === null) return null
  return (
    <>
      <Master spreadId={spreadId} />
      <GridSection
        master={panel.master}
        source={panel.source}
        onSource={(source) => {
          run(sourceOp(panel, source))
        }}
        values={panel.values}
        onValue={(key, value) => {
          run(valueOp(panel, key, value, same))
        }}
        differs={(key) => panel.differs.has(key)}
        same={same}
        onSame={(on) => {
          setSame(on)
          run(sameOp(panel, on))
        }}
      />
      <BackgroundSection
        swatches={BACKGROUNDS}
        value={panel.background}
        onChange={(index) => {
          run(backgroundOp(spreadId, index))
        }}
      />
    </>
  )
}
