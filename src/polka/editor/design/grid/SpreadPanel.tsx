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
 * the fields mounted): the switched-off state is held for its spread only.
 */
export function SpreadPanel({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const panel = spreadGridPanel(book, spreadId)
  // the spread whose `Same on all sides` was switched off: a turn to another spread reads its own margins again
  const [offOn, setOffOn] = useState<string | null>(null)
  const off = offOn === spreadId
  const setOff = (on: boolean) => {
    setOffOn(on ? spreadId : null)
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
