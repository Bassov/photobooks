import { useLayoutEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { getSpreadPaintSnapshot } from '../../../editor/bookStore'
import { Carried, InsertLine, PageDrop } from '../../kitBook'
import { dropFrames, NEW_SPREAD, pageDrops, type PageSide } from './dropPlaces'
import { useCarry, type Hand } from './useCarry'

const pct = (n: number) => `${String(n * 100)}%`

/** A single page's box is half a pair's: the kit's `PageDrop` (47 % of a pair, 1.5 % in) stands in a pair's box
 *  laid over it, so it takes the page as it takes a pair's page. */
const PAIR_OVER: Record<PageSide, CSSProperties> = {
  L: { position: 'absolute', inset: 0, width: '200%', pointerEvents: 'none' },
  R: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '-100%',
    width: '200%',
    pointerEvents: 'none',
  },
}

/** The white pages that take tray photos and the lit frame, over the paper on the table. */
function TableMarks({ spreadId, hand }: { spreadId: string; hand: Hand }) {
  // the paper stands before anything is carried over it: read once, as the hand comes
  const [paper] = useState(() =>
    document.querySelector<HTMLElement>('.po-spread .pk-spread'),
  )
  const aim = hand.aim
  const lit = aim?.kind === 'page' ? aim.side : null
  useLayoutEffect(() => {
    const el =
      lit === null
        ? null
        : (paper?.querySelector(`.pk-pagedrop[data-page="${lit}"]`) ?? null)
    el?.setAttribute('data-target', '')
    return () => el?.removeAttribute('data-target')
  }, [paper, lit])
  const resolved = getSpreadPaintSnapshot(spreadId)?.resolved
  if (paper === null || resolved === undefined) return null
  const single = paper.closest('[data-side]')?.getAttribute('data-side')
  const side: PageSide | null =
    single === 'left' ? 'L' : single === 'right' ? 'R' : null
  const frames = dropFrames(
    resolved.items,
    resolved.spreadWidthMm,
    resolved.spreadHeightMm,
    side,
  )
  const pages = hand.from.kind === 'tray' ? pageDrops(frames) : []
  const target =
    aim?.kind === 'frame'
      ? resolved.items.find((i) => i.frameId === aim.frameId)
      : undefined
  const box = target && {
    left: pct(target.rectMm.x / resolved.spreadWidthMm),
    top: pct(target.rectMm.y / resolved.spreadHeightMm),
    width: pct(target.rectMm.width / resolved.spreadWidthMm),
    height: pct(target.rectMm.height / resolved.spreadHeightMm),
    ...(target.rotation === 0
      ? {}
      : { rotate: `${String(target.rotation)}deg` }),
    pointerEvents: 'none' as const,
  }
  return createPortal(
    <>
      {pages.map((page) =>
        side === null ? (
          <PageDrop key={page} side={page} />
        ) : (
          <div key={page} style={PAIR_OVER[side]}>
            <PageDrop side={page} />
          </div>
        ),
      )}
      {box === undefined ? null : (
        <div className="pk-slot" data-target="" style={box} />
      )}
    </>,
    paper,
  )
}

/** The line of the gap under the pointer in the whole book, with the kit's `New spread`. */
function GapLine({ hand }: { hand: Hand }) {
  const [wrap] = useState(() =>
    document.querySelector<HTMLElement>('.pk-flatplan .pk-fp-wrap'),
  )
  const gap = hand.aim?.kind === 'gap' ? hand.aim.gap : null
  if (wrap === null || gap === null) return null
  return createPortal(
    <InsertLine
      left={gap.left}
      top={gap.top}
      height={gap.height}
      word={NEW_SPREAD}
    />,
    wrap,
  )
}

/**
 * Photos carried by the pointer (Spec rd-prod-w2 §9 P13): the kit's `Carried` on the pointer and its way back, and
 * the places it may go: on the spread on the table (`spreadId`) its white pages (`PageDrop`) and the lit frame; in
 * the whole book (no `spreadId`) the line of a gap (`InsertLine`).
 */
export function CarryLayer({ spreadId }: { spreadId?: string }) {
  const { hand, settle } = useCarry(
    spreadId === undefined ? { kind: 'book' } : { kind: 'spread', spreadId },
  )
  if (hand === null) return null
  return (
    <>
      {hand.back === null ? (
        spreadId === undefined ? (
          <GapLine hand={hand} />
        ) : (
          <TableMarks spreadId={spreadId} hand={hand} />
        )
      ) : null}
      <Carried
        photos={hand.photos}
        x={hand.x}
        y={hand.y}
        width={hand.width}
        height={hand.height}
        grow={hand.grow}
        back={hand.back}
        onBack={settle}
      />
    </>
  )
}
