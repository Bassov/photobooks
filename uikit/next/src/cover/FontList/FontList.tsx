import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  useContext,
  useId,
  useState,
} from "react"
import { Button, Dialog, ListBoxItem } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { ListBox, ListBoxSection } from "../../ui/ListBox/ListBox"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { SearchField } from "../../ui/SearchField/SearchField"
import { type CoverFont, FONTS } from "../demo/cover"
import { type AddedFont, addedStyle, BookFontsContext } from "../demo/fonts"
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

/** A row's font: a built-in one in its family (and italic), or a font added from a file in its own face. */
type RowFont = { kind: "built"; font: CoverFont } | { kind: "added"; font: AddedFont }

const rowStyle = (row: RowFont): CSSProperties =>
  row.kind === "added"
    ? addedStyle(row.font)
    : { fontFamily: row.font.family, fontStyle: row.font.italic ? "italic" : undefined }

/** A font's row: its name in its own face, 17 px; the tick on the title's font. */
function FontRow({ row }: { row: RowFont }) {
  const { name } = row.font
  return (
    <ListBoxItem
      id={name}
      textValue={name}
      className="pk-list-row pk-fontlist-row"
      style={rowStyle(row)}
    >
      {({ isSelected }) => (
        <>
          <span className="pk-list-text">{name}</span>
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
 *  picks and closes; Esc closes; focus goes back to `FontButton`. The book's added fonts (C16, `BookFontsContext`)
 *  stand last under `In this book`, each in its own face. Slots for later items: the way in and the busy add row
 *  (C17), the foot's warning (C18), an unloaded row (C19). */
export function FontList({ font, onFont, triggerRef, crossOffset }: FontListProps) {
  const [query, setQuery] = useState("")
  const exts = useId()
  const added = useContext(BookFontsContext)
  const q = query.trim().toLowerCase()
  const has = (f: { name: string }) => f.name.toLowerCase().includes(q)
  const shown = FONTS.filter(has)
  const inBook: RowFont[] = [
    ...shown.filter((f) => f.inBook).map((f): RowFont => ({ kind: "built", font: f })),
    ...added.filter(has).map((f): RowFont => ({ kind: "added", font: f })),
  ]
  const more = shown.filter((f) => !f.inBook).map((f): RowFont => ({ kind: "built", font: f }))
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
                    {inBook.map((r) => (
                      <FontRow key={r.font.name} row={r} />
                    ))}
                  </ListBoxSection>
                ) : null}
                {more.length > 0 ? (
                  <ListBoxSection title="More fonts">
                    {more.map((r) => (
                      <FontRow key={r.font.name} row={r} />
                    ))}
                  </ListBoxSection>
                ) : null}
              </ListBox>
            </div>
            <hr className="pk-fontlist-rule" />
            {/* drawn and inert until C17 reads the chosen file (rd-cover-1 4.9.1) */}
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
