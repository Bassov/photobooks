import {
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react'
import { Button, ProgressBar } from 'react-aria-components'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { Icon } from '../../../kit'
import { runLabel, type TrayRun } from '../../../kitFrame'
import { Carried } from '../../../kitBook'
import { useView } from '../../state/view'
import { spreadPlacedIds } from '../../tray/trayPhotos'
import { TrayHost } from '../../tray/TrayHost'
import { useTrayRun } from '../../tray/useTrayRun'
import { watchFill } from './fill'
import { usePlace, usePlaceTray } from './usePlace'

/** The book's photos placed in a spread's frame, of all of them (the tray's counts). */
function useCounts() {
  const book = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book,
    () => getBookStoreSnapshot().book,
  )
  const placed = spreadPlacedIds(book.spreads)
  const n = book.gallery.filter((id) => placed.has(id)).length
  return { placed: n, all: book.gallery.length }
}

/** The folder's run on the line: its words and count, then the 120 × 3 line. */
function RunPart({ run }: { run: TrayRun }) {
  const id = useId()
  const value = Math.round((run.done / run.all) * 100)
  return (
    <>
      <span className="pk-trayline-counts pk-trayline-run">
        <span id={id}>{runLabel(run.kind)}</span>
        <span>
          {run.done} of {run.all}
        </span>
      </span>
      <ProgressBar
        className="pk-prog-t pk-trayline-run-t"
        aria-labelledby={id}
        value={value}
        style={{ '--v': `${String(value)}%` } as CSSProperties}
      />
    </>
  )
}

/**
 * The one-line tray (the kit's `TrayLine`, held back from the frame door for the app's `exactOptionalPropertyTypes`,
 * so its markup is drawn here with its own classes; the stylesheet ships with the kit's `Tray`): `Photos`, the
 * counts, the folder's run, `Show photos`.
 */
function OneLine({ onShow }: { onShow: () => void }) {
  const c = useCounts()
  const { run } = useTrayRun()
  return (
    <>
      <b className="pk-trayline-word">Photos</b>
      <span className="pk-trayline-counts">
        <span>
          {c.placed} of {c.all} placed
        </span>
        <span>{c.all - c.placed} unplaced</span>
      </span>
      {run ? <RunPart run={run} /> : null}
      <Button className="pk-trayline-show" onPress={onShow}>
        <span>Show photos</span>
        <Icon name="up" />
      </Button>
    </>
  )
}

/**
 * Design's tray (Spec rd-prod-w3 §11 P28a, UI ref kit `photos-in-design`): one line; `Show photos` opens wave 2's
 * `TrayHost` (imported, unedited: its height key, carry, Replace's choosing, the tick's jump and `Fill empty
 * frames`). A tile carried onto a frame of the open spread drops there, the kit's `Carried` on the pointer
 * (`usePlace`, which also steps the layouts by ⇧[ ⇧]); the fill's toast is Design's (`watchFill`).
 */
export function TrayLineHost() {
  const { spreadId } = useView()
  const [shown, setShown] = useState(false)
  const { hand, settle } = usePlace(spreadId)
  usePlaceTray(shown, setShown)
  // the fill button stands only in the full tray
  useEffect(() => (shown ? watchFill() : undefined), [shown])
  return (
    <>
      {shown ? (
        <TrayHost />
      ) : (
        <OneLine
          onShow={() => {
            setShown(true)
          }}
        />
      )}
      {hand === null ? null : (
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
      )}
    </>
  )
}
