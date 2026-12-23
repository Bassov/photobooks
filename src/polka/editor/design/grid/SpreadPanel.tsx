import { useState, useSyncExternalStore } from 'react'
import type { BookOp } from '../../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { BACKGROUNDS, BackgroundSection, GridSection } from '../../../kitDesign'
import { useSame } from '../../state/useSame'
import { Master } from '../panel/slots/Master'
import './grid.css'
import {
  backgroundOp,
  sameOp,
  samePanel,
  sameShown,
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
 * `BackgroundSection`. Each committed number, source, `Same on all sides` and swatch is one op. `Same on all sides`
 * reads from the four margins as the master's panel does (`sameShown`, M318); switched off it stays off until the
 * source changes (kit `customOf`: Custom takes the master's switch). Not keyed by the spread (a turn keeps
 * the fields mounted): a new `spreadId` drops the switched-off state, as a mount did.
 */
export function SpreadPanel({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  // a book edit that leaves the spread's grid and colour as they were (a guide pulled out, a frame moved) keeps the
  // panel, so its fields are not drawn again
  const panel = useSame(spreadGridPanel(book, spreadId), samePanel)
  const [off, setOff] = useState(false)
  // a turn to another spread starts it again, as a mount would: the switch reads from that spread's margins
  const [shownFor, setShownFor] = useState(spreadId)
  if (shownFor !== spreadId) {
    setShownFor(spreadId)
    setOff(false)
  }
  if (panel === null) return null
  const same = sameShown(panel, off)
  return (
    <>
      <Master spreadId={spreadId} />
      <GridSection
        master={panel.master}
        source={panel.source}
        onSource={(source) => {
          setOff(false)
          run(sourceOp(panel, source))
        }}
        values={panel.values}
        onValue={(key, value) => {
          run(valueOp(panel, key, value, same))
        }}
        differs={(key) => panel.differs.has(key)}
        same={same}
        onSame={(on) => {
          setOff(!on)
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
