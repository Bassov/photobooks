import type { CSSProperties } from 'react'
import { getSpreadPaintSnapshot } from '../../../../editor/bookStore'
import {
  getProblemRevisionSnapshot,
  missingAssetChecker,
} from '../../../../editor/relink/hatch'
import { SpreadView } from '../../../../render/SpreadView'
import {
  Paper,
  type PaperBoxPart,
  type PaperParts,
  type PaperSlotPart,
} from '../Paper'
import { PaperPhoto } from '../PaperPhoto'
import { usePaper } from '../usePaper'
import { PAPER_TEST_IDS as IDS } from './paperTestBook.test-helpers'

/** A pair's width on the test page (px). */
const WIDTH = 840

const pct = (share: number) => `${String(share * 100)}%`

/** Stand-in for the kit's `PaperBox` until `kitBook.ts` opens it. */
function TestBox({ pages, side, style, children }: PaperBoxPart) {
  return (
    <div
      className="po-paper-test-box"
      data-pages={pages}
      data-side={side}
      style={{ ...style, position: 'relative', overflow: 'hidden' }}
    >
      {children}
    </div>
  )
}

/** Stand-in for the kit's `Slot` until `kitBook.ts` opens it. */
function TestSlot({ frame, photo, angle }: PaperSlotPart) {
  const kind =
    photo === null ? 'empty' : photo.missing === true ? 'missing' : 'waiting'
  const style: CSSProperties = {
    position: 'absolute',
    left: pct(frame.x),
    top: pct(frame.y),
    width: pct(frame.w),
    height: pct(frame.h),
    ...(angle === undefined ? {} : { rotate: `${String(angle)}deg` }),
  }
  return <div className="po-paper-test-slot" data-kind={kind} style={style} />
}

const PARTS: PaperParts = { Box: TestBox, Slot: TestSlot }

/** The old tree's paper of the pair at the same size. */
function OldPair() {
  const snapshot = getSpreadPaintSnapshot(IDS.pair)
  if (snapshot === undefined) {
    return null
  }
  return (
    <SpreadView
      spreadId={IDS.pair}
      resolved={snapshot.resolved}
      pxPerMm={WIDTH / snapshot.resolved.spreadWidthMm}
      previewUrlFor={snapshot.previewUrlFor}
      isMissingAsset={missingAssetChecker(getProblemRevisionSnapshot())}
    />
  )
}

/** P14's pale photo of the pair's first frame, over nothing. */
function PalePhoto() {
  const paper = usePaper(IDS.pair, WIDTH)
  if (paper === undefined) {
    return null
  }
  return <PaperPhoto paper={paper} frameId="photo" opacity={0.4} />
}

const PAGE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 2147483647,
  overflow: 'auto',
  padding: 24,
  background: '#ffffff',
}

const LABEL: CSSProperties = {
  margin: '12px 0 4px',
  font: '12px/16px sans-serif',
}

/** What the test page draws: all, or one pair alone at the top (pixel twins). */
export type PaperTestView = 'all' | 'old' | 'new' | 'under' | 'plain'

/** The `under` probe's colour: on no photo or page of the test book. */
export const UNDER_PROBE_COLOR = '#0080ff'

const UNDER_PROBE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: UNDER_PROBE_COLOR,
}

/**
 * P24p (`e2e/polka-paper-under.spec.ts`): the pair and the last page (its
 * photo full-bleed), with a probe as `under` or none, at the same place.
 */
function UnderPapers({ probe }: { probe: boolean }) {
  const under = probe ? (
    <div data-testid="under-probe" style={UNDER_PROBE} />
  ) : undefined
  return (
    <div className="po-paper-test" style={PAGE}>
      <p style={LABEL}>{probe ? 'Under' : 'No under'}</p>
      <div data-testid="paper-under-pair">
        <Paper spreadId={IDS.pair} width={WIDTH} parts={PARTS} under={under} />
      </div>
      <div data-testid="paper-under-last">
        <Paper spreadId={IDS.last} width={WIDTH} parts={PARTS} under={under} />
      </div>
    </div>
  )
}

/**
 * The paper's test page (`e2e/polka-paper.spec.ts`): the old tree's paper of
 * the pair, the new paper of the same pair at the same size, page 1, the
 * last page, a cell and the pale photo. `old` and `new` draw that pair alone
 * at the same place, so their pixels compare with no raster offset; so do
 * `under` and `plain` (the pair and the last page, with an `under` or none).
 */
export function PaperTestPage({ view }: { view: PaperTestView }) {
  if (view === 'under' || view === 'plain') {
    return <UnderPapers probe={view === 'under'} />
  }
  if (view !== 'all') {
    return (
      <div className="po-paper-test" style={PAGE}>
        <p style={LABEL}>Pair</p>
        {view === 'old' ? (
          <div data-testid="paper-old" style={{ width: WIDTH }}>
            <OldPair />
          </div>
        ) : (
          <div data-testid="paper-new">
            <Paper spreadId={IDS.pair} width={WIDTH} parts={PARTS} />
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="po-paper-test" style={PAGE}>
      <p style={LABEL}>Old</p>
      <div data-testid="paper-old" style={{ width: WIDTH }}>
        <OldPair />
      </div>
      <p style={LABEL}>New</p>
      <div data-testid="paper-new">
        <Paper spreadId={IDS.pair} width={WIDTH} parts={PARTS} />
      </div>
      <p style={LABEL}>Page 1 and the last page</p>
      <div data-testid="paper-first">
        <Paper spreadId={IDS.first} width={WIDTH} parts={PARTS} />
      </div>
      <div data-testid="paper-last">
        <Paper spreadId={IDS.last} width={WIDTH} parts={PARTS} />
      </div>
      <p style={LABEL}>A cell</p>
      <div data-testid="paper-cell">
        <Paper spreadId={IDS.pair} width={280} parts={PARTS} thumb />
      </div>
      <p style={LABEL}>Pale photo</p>
      <div
        data-testid="paper-photo"
        style={{ position: 'relative', width: WIDTH, height: 320 }}
      >
        <PalePhoto />
      </div>
    </div>
  )
}
