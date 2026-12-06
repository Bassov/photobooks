import type { Master } from "../demo/masters"
import "./MasterTagButton.css"

export interface MasterTagButtonProps {
  /** The spread's master; undefined for none (`None`). */
  master?: Master
  /** The spread's pages, for the name: `7–8`. */
  pages: string
}

/** A spread's master in its label row in Design (Studio kit.css `.k-mtag`; rd-masters Spec 3, hand-off 4.2): the
 *  master's letter, or `None`. At rest only (M1): out of the Tab order (the book is one Tab stop; Tab to the tag
 *  and its menu are M6). Named `Master of pages 7–8: A Default` (`…: none`). */
export function MasterTagButton({ master, pages }: MasterTagButtonProps) {
  return (
    <button
      type="button"
      className="pk-mtag"
      tabIndex={-1}
      data-none={master ? undefined : ""}
      aria-label={`Master of pages ${pages}: ${master ? `${master.letter} ${master.name}` : "none"}`}
    >
      {master ? master.letter : "None"}
    </button>
  )
}
