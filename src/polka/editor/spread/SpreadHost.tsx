import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { OnTable, PaperBox, Slot } from '../../kitBook'
import { SpreadBar, useTableCamera, type Camera } from '../../kitFrame'
import type { LayoutsBar } from '../layouts/useLayoutsBar'
import { Paper, type PaperParts } from '../paper/Paper'
import { sideOf } from '../paper/usePaper'
import { useView } from '../state/view'
import { followCamera, pagerWords, type CameraView } from './arrange'
import { CaptionHost } from './CaptionHost'
import { CarryLayer } from './CarryLayer'
import { CropHost } from './CropHost'
import { PhotoBarHost } from './PhotoBarHost'
import { useQuiet } from './quiet'
import { CarryStatus } from '../../cover/CarryStatus'
import { useCarrySentence } from './useCarry'
import { useEndKeys, useEnds, walk } from '../../cover/walk'
import { usePick } from './usePick'
import './spread.css'

// TEST_FIXTURES_FLAG, the literal check so the deploy build carries no seam
if (import.meta.env.VITE_TEST_FIXTURES === '1') {
  void import('./testing/spreadTestApi')
}

const PARTS: PaperParts = { Box: PaperBox, Slot }

/** The book's spread proportion, width / height (two pages of its trim): the table's place fits it (M310). */
const readAspect = () => {
  const { widthMm, heightMm } = getBookStoreSnapshot().book.settings.trim
  return (2 * widthMm) / heightMm
}

// the pager walks the sequence (P36b): Previous on the first spread and Next on the last go on past the spreads
const previous = () => {
  walk(-1)
}
const next = () => {
  walk(1)
}

/**
 * The product's paper at the width of the kit's paper box it stands in: a pair's width is twice a single page's,
 * and a single page's paper (drawn on its side of a pair's width) is shifted so its page fills the box.
 */
function PaperInBox({
  spreadId,
  side,
}: {
  spreadId: string
  side: 'left' | 'right' | undefined
}) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = box.current?.parentElement
    if (!el) return
    const measure = () => {
      setWidth(el.clientWidth)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  const pair = side === undefined ? width : width * 2
  return (
    <div ref={box} className="po-spread-paper" data-side={side}>
      {width > 0 ? (
        <Paper spreadId={spreadId} width={pair} parts={PARTS} />
      ) : null}
    </div>
  )
}

/** The camera's place at its last fit, while it is at fit (the kit's `Table` re-fits on a resize). */
function useFollow(cam: Camera | null): string {
  const [fit, setFit] = useState<CameraView | null>(null)
  if (cam === null) return 'none'
  const { zoom, x, y, fitted } = cam
  const now: CameraView = { scale: zoom, x, y }
  // the fit is kept while the camera is at it (a resize fits again): state adjusted in render, no effect
  if (
    fitted &&
    !(
      fit !== null &&
      Object.is(fit.scale, now.scale) &&
      Object.is(fit.x, now.x) &&
      Object.is(fit.y, now.y)
    )
  ) {
    setFit(now)
  }
  // at fit the kept fit is now (the render above re-runs with it): none
  return followCamera(now, fit)
}

/**
 * One spread in Arrange (Spec rd-prod-w2 §9 P12): the kit's `OnTable` with the product's paper, placed over the
 * whole table as the kit's Arrange places it, and carried along by the table's camera (zoom, pan) from its fit.
 * A click picks a photo, a click elsewhere lets it go (`usePick`); a double click opens its caption. The kit's
 * `SpreadBar` floats under it in the table's bars (not under the camera): the pager's words over the book's
 * spreads, its arrows off at the first and the last, the layouts row (`useLayoutsBar`; none: Shuffle off).
 */
export function SpreadHost({
  spreadId,
  layouts,
}: {
  spreadId: string
  layouts: LayoutsBar | null
}) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [view, setTableView] = useState<HTMLElement | null>(null)
  const [caption, setCaption] = useState(false)
  const { pickedFrame } = useView()
  const ids = useSyncExternalStore(subscribeBookStore, getSpreadIdsSnapshot)
  const aspect = useSyncExternalStore(
    subscribeBookStore,
    readAspect,
    readAspect,
  )
  const index = ids.indexOf(spreadId)
  const side = sideOf(index, ids.length)
  const [spread, setSpread] = useState<HTMLDivElement | null>(null)
  const quiet = useQuiet(spreadId, spread)
  const cam = useTableCamera()
  const transform = useFollow(cam)
  const onCaption = useCallback((on: boolean) => {
    setCaption(on)
  }, [])
  const pick = usePick({
    spreadId,
    caption,
    onCaption,
    // the camera's hand taken (H): Esc gives it back, the camera's own
    hand: cam?.hand != null,
  })
  const ends = useEnds({ kind: 'spread', spreadId })
  useEndKeys(spreadId, { caption, pickedFrame, cam })
  const sentence = useCarrySentence()

  useLayoutEffect(() => {
    setTableView(anchor.current?.closest<HTMLElement>('.pk-table-view') ?? null)
  }, [])

  const style = { transform } as CSSProperties
  const table = view?.parentElement ?? null
  return (
    <>
      <span ref={anchor} hidden />
      <CarryLayer spreadId={spreadId} />
      {table === null || index < 0
        ? null
        : createPortal(
            <>
              {/* a photo's carry over the spread: the kit's FROM_TRAY (M303) or FROM_FRAME (M323) line at the table's top */}
              <CarryStatus sentence={sentence} />
              <SpreadBar
                mode="arrange"
                pager={pagerWords(index, ids.length)}
                onPrevious={previous}
                onNext={next}
                isFirst={ends.isFirst}
                isLast={ends.isLast}
                layouts={layouts?.row ?? null}
                shuffleOff={layouts === null}
                {...(layouts !== null && { onShuffle: layouts.shuffle })}
              />
            </>,
            table,
          )}
      {table === null || index < 0 || pickedFrame === null ? null : (
        <PhotoBarHost
          key={pickedFrame}
          spreadId={spreadId}
          frameId={pickedFrame}
          table={table}
          caption={caption}
          onCaption={onCaption}
          follow={transform}
        />
      )}
      {view === null || index < 0
        ? null
        : createPortal(
            <div
              ref={setSpread}
              className="po-spread"
              style={style}
              data-picked={pickedFrame ?? undefined}
              onPointerDown={pick.onPointerDown}
            >
              <OnTable
                paper={<PaperInBox spreadId={spreadId} side={side} />}
                side={side}
                aspect={aspect}
                frames={quiet}
                onClick={pick.onClick}
              >
                <CropHost
                  key={pickedFrame}
                  spreadId={spreadId}
                  frameId={pickedFrame}
                  hand={cam?.hand != null}
                />
                {caption && pickedFrame !== null ? (
                  <CaptionHost
                    key={pickedFrame}
                    spreadId={spreadId}
                    frameId={pickedFrame}
                    onClose={() => {
                      setCaption(false)
                    }}
                  />
                ) : null}
              </OnTable>
            </div>,
            view,
          )}
    </>
  )
}
