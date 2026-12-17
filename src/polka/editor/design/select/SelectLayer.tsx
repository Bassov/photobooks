import { useMemo, useState, useSyncExternalStore } from 'react'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import {
  getFrameSelection,
  subscribeFrameSelection,
} from '../../../../editor/frameSelection'
import { Layers, type LayersProps } from '../../../kitDesign'
import { useView } from '../../state/view'
import { useSizingSet } from '../size/useSize'
import { useHeld } from '../state/held'
import { pickedOn, useMarquee } from './usePress'

const NONE: ReadonlySet<string> = new Set()

export type SelectLayerProps = Omit<
  LayersProps,
  'selected' | 'hover' | 'onHover' | 'locked' | 'marquee' | 'handles'
> & {
  /** The spread on the table. */
  spreadId: string
}

/**
 * What the kit's `Layers` is given for the picked frames (Spec rd-prod-w3 §7 P23a): the frames picked on the spread
 * (`frameSelection`, the view's pick for one), the frame under the pointer while nothing is held, the locked
 * frames (their lock, no handles) and the marquee. `Layers` draws the outlines, the handles by `handleSet` at the
 * frame's size on the screen (the set a sizing drag began with while it is held, P23b), the group's box and the
 * locks.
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
  const [hover, setHover] = useState<string | null>(null)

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
    />
  )
}
