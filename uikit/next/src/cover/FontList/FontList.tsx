import { type KeyboardEvent, type MouseEvent, type RefObject, useId, useState } from "react"
import { Button, Dialog, ListBoxItem } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { ListBox, ListBoxSection } from "../../ui/ListBox/ListBox"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { SearchField } from "../../ui/SearchField/SearchField"
import { type CoverFont, FONTS } from "../demo/cover"
import "./FontList.css"

/** The list's width (Studio kit.css `.k-fonts`). */
export const FONT_LIST_W = 240
/** Room between the list and what it keeps clear of: the bar under it, the spine's note at its right. */
export const FONT_LIST_GAP = 10
export const FONT_LIST_CLEAR = 12

export interface FontListProps {
  /** The title's font. */
  font: string
  onFont: (name: string) => void
  /** What the list stands on: the bar (10 px above it). */
  triggerRef: RefObject<HTMLElement | null>
  /** Its left edge from the bar's, in px (the left-edge rule, worked out by `CoverBar`). */
  crossOffset: number
}

/** A font's row: its name in its own face, 17 px; the tick on the title's font. */
function FontRow({ font }: { font: CoverFont }) {
  return (
    <ListBoxItem
      id={font.name}
      textValue={font.name}
      className="pk-list-row pk-fontlist-row"
      style={{ fontFamily: font.family, fontStyle: font.italic ? "italic" : undefined }}
    >
      {({ isSelected }) => (
        <>
          <span className="pk-list-text">{font.name}</span>
          {isSelected ? <Icon name="tick" className="pk-list-tick" /> : null}
        </>
      )}
    </ListBoxItem>
  )
}

/** Whether an event came from the title's own row (a pick that changes nothing still closes the list). */
const onCurrent = (target: EventTarget) =>
  target instanceof Element && target.closest('[role="option"][aria-selected="true"]') !== null

/** The Title font list (Studio kit.css `.k-fonts`, `.k-font`, `.k-fontadd`; kit.js `fontList`): a layer 240 wide
 *  standing on the Cover bar with the search, the fonts this book uses and the others, each in its own face, the
 *  title's with the tick, then `Add a font file…`. The fonts take focus on the title's; ↑ ↓ move, Enter or a click
 *  picks and closes; Esc closes; focus goes back to `FontButton`. Slots for later items: the busy add row (C16), an
 *  added font's row (C17), the foot's warning (C18), an unloaded row (C19). */
export function FontList({ font, onFont, triggerRef, crossOffset }: FontListProps) {
  const [query, setQuery] = useState("")
  const exts = useId()
  const q = query.trim().toLowerCase()
  const shown = FONTS.filter((f) => f.name.toLowerCase().includes(q))
  const inBook = shown.filter((f) => f.inBook)
  const more = shown.filter((f) => !f.inBook)
  return (
    <FloatingPopover
      className="pk-fontlist"
      triggerRef={triggerRef}
      placement="top start"
      offset={FONT_LIST_GAP}
      crossOffset={crossOffset}
      shouldFlip={false}
    >
      <Dialog className="pk-fontlist-layer" aria-label="Title font">
        {({ close }) => (
          <>
            <SearchField
              aria-label="Search fonts"
              placeholder="Search fonts"
              value={query}
              onChange={setQuery}
              className="pk-fontlist-search"
            />
            <div
              onClickCapture={(e: MouseEvent) => {
                if (onCurrent(e.target)) close()
              }}
              onKeyDownCapture={(e: KeyboardEvent) => {
                if ((e.key === "Enter" || e.key === " ") && onCurrent(e.target)) close()
              }}
            >
              <ListBox
                aria-label="Fonts"
                className="pk-fontlist-fonts"
                selectionMode="single"
                disallowEmptySelection
                selectedKeys={[font]}
                autoFocus
                onSelectionChange={(keys) => {
                  if (keys === "all") return
                  const [key] = keys
                  if (typeof key !== "string") return
                  onFont(key)
                  close()
                }}
                renderEmptyState={() => <div className="pk-fontlist-none">No fonts found</div>}
              >
                {inBook.length > 0 ? (
                  <ListBoxSection title="In this book">
                    {inBook.map((f) => (
                      <FontRow key={f.name} font={f} />
                    ))}
                  </ListBoxSection>
                ) : null}
                {more.length > 0 ? (
                  <ListBoxSection title="More fonts">
                    {more.map((f) => (
                      <FontRow key={f.name} font={f} />
                    ))}
                  </ListBoxSection>
                ) : null}
              </ListBox>
            </div>
            <hr className="pk-fontlist-rule" />
            {/* drawn and inert in the kit (spec rd-cover 9): C16 reads the file */}
            <Button className="pk-fontlist-add" aria-label="Add a font file" aria-describedby={exts}>
              <Icon name="plus" />
              <span>Add a font file…</span>
              <span id={exts}>.ttf, .otf</span>
            </Button>
          </>
        )}
      </Dialog>
    </FloatingPopover>
  )
}
