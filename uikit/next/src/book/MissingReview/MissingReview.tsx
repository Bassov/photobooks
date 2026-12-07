import { useId } from "react"
import { Dialog as AriaDialog, ProgressBar, type PressEvent } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Link } from "../../ui/Link/Link"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { MissRow, type MissingFile } from "../MissRow/MissRow"
import "../../ui/Popover/Popover.css"
import "../../ui/ProgressRow/ProgressRow.css"
import "../../frame/LeftOutPopover/LeftOutPopover.css"
import "./MissingReview.css"

export type { MissingFile } from "../MissRow/MissRow"

/** `rest` the rows and the two ways on · `looking` another folder is read, the progress row with `Stop`. Found rows
 *  turn the foot into `Relink N photo(s)`. */
export type ReviewState = "rest" | "looking"

/** "1 photo is" / "2 photos are". */
const photosAre = (n: number) => (n === 1 ? "1 photo is" : `${String(n)} photos are`)
const photos = (n: number) => (n === 1 ? "1 photo" : `${String(n)} photos`)

/** The review's title and help (hand-off 4.8): before anything is found, and once some files are. */
export function reviewWords(files: readonly MissingFile[], folder: string): { title: string; help: string } {
  const found = files.filter((f) => f.found !== undefined)
  const where = found[0]?.found
  if (where === undefined)
    return {
      title: `${photosAre(files.length)} not in ${folder}`,
      help: "The files were moved, renamed or deleted. Their frames print empty until the photos are back.",
    }
  return {
    title: `${String(found.length)} of ${photos(files.length)} found`,
    help: `Found by name, size and date. Relink puts the photo back in its frame and reads it from ${where} from now on.`,
  }
}

export interface MissingReviewProps {
  /** The book's photo folder. */
  folder: string
  /** The files missing from it, in the book's order; found ones carry the folder they were found in. */
  files: readonly MissingFile[]
  state: ReviewState
  /** The folder being looked through while `looking`. */
  looking?: string
  /** `Look in another folder…` (the command, or the link once something is found). */
  onLook: () => void
  /** `Check the folder again`: the book's own folder is read again (a drive plugged back in). */
  onCheck: () => void
  /** `Stop`: the search ends, nothing found by it. */
  onStop: () => void
  /** `Relink N photo(s)`: the found photos go back in their frames. */
  onRelink: () => void
  /** A row's cross: the photo leaves the book (the question of hand-off 4.9 is the caller's). */
  onRemove: (id: string, e: PressEvent) => void
}

/** The progress row of the search (F6 `ProgressRow` in its `wait` form, Studio `33` 2.2 `.k-prog.is-wait` in
 *  `.k-pop-f`): the label and `Stop` at the right, the 3 px line with the running piece. `ProgressRow` holds a
 *  link only when it failed, so the row is drawn here with its classes. */
function Looking({ folder, onStop }: { folder: string; onStop: () => void }) {
  const id = useId()
  return (
    <div className="pk-prog pk-missrev-looking" data-state="wait">
      <div className="pk-prog-h">
        <span id={id}>Looking through {folder}…</span>
        {/* the command it stands in for had focus: Stop takes it */}
        <Link autoFocus onPress={onStop}>
          Stop
        </Link>
      </div>
      <ProgressBar className="pk-prog-t" aria-labelledby={id} isIndeterminate />
    </div>
  )
}

/** The review of missing files (rd-book hand-off 4.8, Studio `02h`, `33` row 2; Spec 3 `MissingReview`): the list
 *  popover of the tray (`LeftOutPopover`'s material and rows), 344 wide, 10 px above the tray's `N missing` link,
 *  left edges in line. The title, a line of help, a `MissRow` a file, then the foot under a hairline: the 28 px
 *  command at the left, the link at the right end. A dialog: focus goes to the foot's command (the way on), Tab
 *  walks the crosses, the command and the link; Esc and a click outside close it and focus goes back to the link.
 *  Use inside the link's `DialogTrigger`. */
export function MissingReview({
  folder,
  files,
  state,
  looking,
  onLook,
  onCheck,
  onStop,
  onRelink,
  onRemove,
}: MissingReviewProps) {
  const { title, help } = reviewWords(files, folder)
  const found = files.filter((f) => f.found !== undefined).length
  const foot =
    state === "looking" ? (
      <Looking folder={looking ?? folder} onStop={onStop} />
    ) : found > 0 ? (
      <>
        <Button size={28} autoFocus onPress={onRelink}>
          Relink {photos(found)}
        </Button>
        <Link onPress={onLook}>Look in another folder…</Link>
      </>
    ) : (
      <>
        <Button size={28} autoFocus onPress={onLook}>
          Look in another folder…
        </Button>
        <Link onPress={onCheck}>Check the folder again</Link>
      </>
    )
  return (
    // React Aria floors the popover's edge to a whole pixel: 10.5 keeps the gap within half a pixel of 10
    <FloatingPopover placement="top start" offset={10.5} className="pk-pop pk-leftout-pop pk-missrev">
      <AriaDialog className="pk-pop-dialog" aria-label="Missing files">
        <b className="pk-leftout-title">{title}</b>
        <p className="pk-leftout-help">{help}</p>
        <div role="list" aria-label="Files">
          {files.map((f) => (
            <div key={f.id} role="listitem">
              <MissRow
                file={f}
                onRemove={(e) => {
                  onRemove(f.id, e)
                }}
              />
            </div>
          ))}
        </div>
        <div className="pk-leftout-foot pk-missrev-foot" data-looking={state === "looking" ? "" : undefined}>
          {foot}
        </div>
      </AriaDialog>
    </FloatingPopover>
  )
}
