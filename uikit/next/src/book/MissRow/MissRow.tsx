import { Button as AriaButton, type PressEvent } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import "../../frame/LeftOutPopover/LeftOutPopover.css"
import "./MissRow.css"

/** A file of the review of missing files (rd-book hand-off 4.8). */
export interface MissingFile {
  /** The photo's id in the book. */
  id: string
  /** The file's name, as the folder had it. */
  file: string
  /** Where it is: `pages 1–2`, `cover`, or `in no frame`. */
  where: string
  /** The folder it was found in; not found while unset. */
  found?: string
}

export interface MissRowProps {
  file: MissingFile
  /** The cross: the photo leaves the book (hand-off 4.9). */
  onRemove: (e: PressEvent) => void
}

/** A row of the review (Studio kit.js `missRow`, kit.css `.k-frow.is-miss`, `.is-found`): the list popover's row
 *  (26 tall, the name in Geist Mono 11.5); at the right where the photo is (11.5 `--ink-2`), then 6 px on the
 *  22 × 22 cross `Remove from the book`. Found: the 12 px tick and `Found in …` (11.5 / 500 ink), no cross,
 *  padding-right 8. */
export function MissRow({ file, onRemove }: MissRowProps) {
  const found = file.found !== undefined
  return (
    <div className="pk-leftout-row pk-missrow" data-found={found ? "" : undefined}>
      <span className="pk-leftout-file" title={file.file}>
        {file.file}
      </span>
      <small className="pk-missrow-where">
        {found ? (
          <>
            <Icon name="tick" />
            <span>Found in {file.found}</span>
          </>
        ) : (
          // rd-book M202: `pages 1–2` with the wide digit dash
          <span>
            <NumRange>{file.where}</NumRange>
          </span>
        )}
      </small>
      {found ? null : (
        // the word as the Studio's `title`, as the list popover's rows have it
        <span className="pk-leftout-xwrap pk-missrow-xwrap" title="Remove from the book">
          <AriaButton className="pk-leftout-x" aria-label={`Remove ${file.file} from the book`} onPress={onRemove}>
            <Icon name="x" />
          </AriaButton>
        </span>
      )}
    </div>
  )
}
