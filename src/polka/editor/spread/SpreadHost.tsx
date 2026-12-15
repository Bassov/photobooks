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
  getSpreadIdsSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { OnTable, PaperBox, Slot } from '../../kitBook'
import { useTableCamera, type Camera } from '../../kitFrame'
import { Paper, type PaperParts } from '../paper/Paper'
import { sideOf } from '../paper/usePaper'
import { useView } from '../state/view'
import { followCamera, type CameraView } from './arrange'
import { CaptionHost } from './CaptionHost'
import { usePick } from './usePick'
import './spread.css'

const PARTS: PaperParts = { Box: PaperBox, Slot }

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
  if (fitted || fit === null) return 'none'
  return followCamera(now, fit)
}

/**
 * One spread in Arrange (Spec rd-prod-w2 §9 P12): the kit's `OnTable` with the product's paper, placed over the
 * whole table as the kit's Arrange places it, and carried along by the table's camera (zoom, pan) from its fit.
 * A click picks a photo, a click elsewhere lets it go (`usePick`); a double click opens its caption.
 */
export function SpreadHost({ spreadId }: { spreadId: string }) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [view, setTableView] = useState<HTMLElement | null>(null)
  const [caption, setCaption] = useState(false)
  const { pickedFrame } = useView()
  const ids = useSyncExternalStore(subscribeBookStore, getSpreadIdsSnapshot)
  const index = ids.indexOf(spreadId)
  const side = sideOf(index, ids.length)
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

  useLayoutEffect(() => {
    setTableView(anchor.current?.closest<HTMLElement>('.pk-table-view') ?? null)
  }, [])

  const style = { transform } as CSSProperties
  return (
    <>
      <span ref={anchor} hidden />
      {view === null || index < 0
        ? null
        : createPortal(
            <div
              className="po-spread"
              style={style}
              data-picked={pickedFrame ?? undefined}
              onPointerDown={pick.onPointerDown}
            >
              <OnTable
                paper={<PaperInBox spreadId={spreadId} side={side} />}
                side={side}
                onClick={pick.onClick}
              >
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
