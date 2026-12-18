import { type CSSProperties, useLayoutEffect, useState } from 'react'
import { useTableCamera } from '../../../kitFrame'
import { CropHost } from '../../spread/CropHost'
import '../../spread/spread.css'
import { useCropEnds, useEndOnPick } from './cropKeys'

const FILL: CSSProperties = { position: 'absolute', inset: 0 }
/** Crop's corners, hits and lines in screen px at the camera's zoom (M307): `CropHost`'s length is the kit stage's
 *  `--pk-px` here (`spread.css` hands it down to `.po-crop`). */
const SCREEN_PX = { '--po-crop-px': 'var(--pk-px)' } as CSSProperties

/**
 * The layer's box: `CropHost` reads its paper's px per mm from `clientWidth`, a whole number, while Design's stage
 * is as wide as the camera makes it (a fraction). So the host is laid out at the next whole width and scaled back to
 * the stage's own: its pale photo then stands on the frame's photo to the paper's own fraction.
 */
function useWholeBox(): [(el: HTMLDivElement | null) => void, CSSProperties] {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const stage = el?.parentElement
    if (stage == null) return
    // the stage's layout box to the fraction (its first report comes on observe)
    const ro = new ResizeObserver(([entry]) => {
      if (entry !== undefined)
        setBox({ w: entry.contentRect.width, h: entry.contentRect.height })
    })
    ro.observe(stage)
    return () => {
      ro.disconnect()
    }
  }, [el])
  if (box === null || box.w <= 0) return [setEl, FILL]
  const whole = Math.ceil(box.w)
  const s = box.w / whole
  return [
    setEl,
    {
      position: 'absolute',
      left: 0,
      top: 0,
      width: whole,
      height: box.h / s,
      scale: String(s),
      transformOrigin: '0 0',
    },
  ]
}

/**
 * A photo frame in crop in Design (Spec rd-prod-w3 §11 P28b): wave 2's `CropHost` (P14), unedited, in `Layers`'
 * `crop` slot. A drag moves the photo, a corner sizes it, a wheel over the frame zooms it, each one step `Crop
 * photo`; the wheel over the pale photo stays the camera's (the pale part takes no pointer). The ring's presses
 * stop here, so the table never reads them as a press on the paper. Enter, Esc or a press off the ring end it.
 */
export function CropInDesign({
  spreadId,
  frameId,
}: {
  spreadId: string
  frameId: string
}) {
  const cam = useTableCamera()
  const [ref, box] = useWholeBox()
  useEndOnPick(spreadId, frameId)
  useCropEnds()
  return (
    <div
      ref={ref}
      className="po-crop-design"
      style={{ ...box, ...SCREEN_PX, pointerEvents: 'none' }}
      onPointerDown={(e) => {
        e.stopPropagation()
      }}
    >
      <CropHost
        spreadId={spreadId}
        frameId={frameId}
        hand={cam?.hand != null}
      />
    </div>
  )
}
