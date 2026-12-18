import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { registerKeymap } from '../../../../editor/editorKeymap'
import {
  getFrameSelection,
  subscribeFrameSelection,
} from '../../../../editor/frameSelection'
import { Slot } from '../../../kitBook'
import {
  angleOf,
  CarriedCopy,
  DESIGN_SIZE,
  Layers,
  type Angles,
  type LayerFrame,
  type LayersProps,
} from '../../../kitDesign'
import { PaperPhoto } from '../../paper/PaperPhoto'
import { sideOf, usePaper, type PaperState } from '../../paper/usePaper'
import { useView } from '../../state/view'
import { useDrawn } from '../draw/useDraw'
import { copyPaperPlace, copyShows, useCarry } from '../move/useCopy'
import { useSizingSet } from '../size/useSize'
import { useHeld } from '../state/held'
import { frameKeys } from './keys'
import { pickedOn, useMarquee } from './usePress'

const NONE: ReadonlySet<string> = new Set()
const UPRIGHT: Angles = {}

export type SelectLayerProps = Omit<
  LayersProps,
  | 'selected'
  | 'hover'
  | 'onHover'
  | 'locked'
  | 'marquee'
  | 'handles'
  | 'carried'
  | 'drawn'
> & {
  /** The spread on the table. */
  spreadId: string
}

/** What a carried copy shows (Spec rd-prod-w3 R2): the product's picture of the frame (`PaperPhoto`) cut by the
 *  copy's box, turned back so the paper's own turn is the copy's; the kit's empty `Slot` for an empty frame;
 *  nothing for text (its line only). */
/** @public for its test: the copy's paper outside the layer. */
export function CopyPaper({
  paper,
  frame,
  angle,
  size,
}: {
  paper: PaperState | undefined
  frame: LayerFrame
  angle: number
  size: { w: number; h: number }
}) {
  const shows = copyShows(paper?.resolved.items, frame.id)
  if (shows === 'empty')
    return <Slot frame={{ x: 0, y: 0, w: 1, h: 1 }} photo={null} />
  if (paper === undefined || shows === null) return null
  return (
    <div
      className="po-copy-paper"
      style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}
    >
      <div
        className="po-copy-paper-spread"
        style={{ position: 'absolute', ...copyPaperPlace(frame, angle, size) }}
      >
        <PaperPhoto paper={paper} frameId={frame.id} opacity={1} />
      </div>
    </div>
  )
}

/** The copies carried with Alt (P23c): the kit's `CarriedCopy` at each picked frame's place moved by the carry. */
function CarriedCopies({
  spreadId,
  frames,
  angles,
  size,
}: {
  spreadId: string
  frames: readonly LayerFrame[]
  angles: Angles
  size: { w: number; h: number }
}) {
  const carry = useCarry()
  const ids = useSyncExternalStore(subscribeBookStore, getSpreadIdsSnapshot)
  // a single page's layer is the page's box: the paper's px per mm come from the pair's width (M326)
  const single = sideOf(ids.indexOf(spreadId), ids.length) !== undefined
  const paper = usePaper(spreadId, single ? size.w * 2 : size.w)
  if (carry?.spreadId !== spreadId) return null
  return frames
    .filter((f) => carry.ids.includes(f.id))
    .map((f) => {
      const angle = angleOf(angles, f.id)
      return (
        <CarriedCopy
          key={f.id}
          frame={{ ...f, kind: 'photo', x: f.x + carry.fx, y: f.y + carry.fy }}
          angle={angle}
          paper={
            <CopyPaper paper={paper} frame={f} angle={angle} size={size} />
          }
        />
      )
    })
}

/**
 * What the kit's `Layers` is given for the picked frames (Spec rd-prod-w3 §7 P23a): the frames picked on the spread
 * (`frameSelection`, the view's pick for one), the frame under the pointer while nothing is held, the locked
 * frames (their lock, no handles) and the marquee. `Layers` draws the outlines, the handles by `handleSet` at the
 * frame's size on the screen (the set a sizing drag began with while it is held, P23b), the group's box and the
 * locks. P23c: the copies carried with Alt, the frame the Frame tool draws, and Select's frame keys (lock, delete,
 * the clipboard, the order) while the layer shows.
 */
export function SelectLayer({ spreadId, ...layers }: SelectLayerProps) {
  const { pickedFrame } = useView()
  const selection = useSyncExternalStore(
    subscribeFrameSelection,
    getFrameSelection,
  )
  const spreads = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book.spreads,
  )
  const held = useHeld()
  const marquee = useMarquee()
  const sizing = useSizingSet()
  const drawn = useDrawn()
  const [hover, setHover] = useState<string | null>(null)
  useEffect(() => registerKeymap(frameKeys()), [])

  const picked = pickedOn(spreadId, pickedFrame, selection)
  const selected = useMemo(
    () => layers.frames.filter((f) => picked.includes(f.id)).map((f) => f.id),
    [layers.frames, picked],
  )
  const spread = spreads.find((s) => s.id === spreadId)
  const locked = useMemo(() => {
    const ids = (spread?.frames ?? [])
      .filter((f) => f.locked === true)
      .map((f) => f.id)
    return ids.length === 0 ? NONE : new Set(ids)
  }, [spread])
  return (
    <Layers
      {...layers}
      selected={selected}
      hover={held.kind === 'none' ? hover : null}
      onHover={setHover}
      locked={locked}
      marquee={marquee}
      handles={sizing}
      drawn={drawn}
      carried={
        held.carried.length === 0 ? null : (
          <CarriedCopies
            spreadId={spreadId}
            frames={layers.frames}
            angles={layers.angles ?? UPRIGHT}
            size={layers.size ?? DESIGN_SIZE}
          />
        )
      }
    />
  )
}
