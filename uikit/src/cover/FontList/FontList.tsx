import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { Button, Dialog, ListBoxItem } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { ListBox, ListBoxSection } from "../../ui/ListBox/ListBox"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { SearchField } from "../../ui/SearchField/SearchField"
import { Spinner } from "../../ui/Spinner/Spinner"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { WarnBlock } from "../BookSettings/WarnBlock"
import { addedStyle, lostFont } from "../designs"
import type { FontSaying, FontWords } from "../fontWords"
import type { AddedFont, CoverFont, FontFoot, FontReader } from "../types"
import "./FontList.css"

/** The list's width (Studio kit.css `.k-fonts`). */
export const FONT_LIST_W = 240
/** Room between the list and what it keeps clear of: the bar under it, the spine's note at its right. */
export const FONT_LIST_GAP = 10
export const FONT_LIST_CLEAR = 12
/** The list's top stays this far under the table's top edge (rd-cover-1 4.9.2). */
export const FONT_LIST_TOP = 8
/** The list's own padding, top and bottom (8 6 6). */
const PAD_Y = 14

export interface FontListProps {
  /** The title's font. */
  font: string
  onFont: (name: string) => void
  /** What the list stands on: the bar (10 px above it). */
  triggerRef: RefObject<HTMLElement | null>
  /** Its left edge from the bar's, in px (the left-edge rule, worked out by `CoverBar`). */
  crossOffset: number
  /** The reader of font files (C17, held by `CoverBar`); without it the last row reads nothing. */
  reader?: FontReader | undefined
  /** What the list says at its foot, under the last row. */
  foot?: FontFoot | undefined
  /** The built-in faces the list offers, `inBook` ones under `In this book`. */
  faces: readonly CoverFont[]
  /** The book's fonts added from files (C16): last under `In this book`, each in its own face. */
  added: readonly AddedFont[]
  /** The words for a font that did not load, with its file's name (`fontWords` with the caller's fallback). */
  words: (kind: FontSaying, file: string) => FontWords
  /** `Add a font file…` and the rule above it are drawn (default); `false`: neither, nor the file input. */
  canAdd?: boolean | undefined
}

/** A row's font: a built-in one in its family (and italic), or a font added from a file in its own face. */
type RowFont = { kind: "built"; font: CoverFont } | { kind: "added"; font: AddedFont }

/** A row's face; an added font whose file did not load: none (the list's interface face, C19). */
const rowStyle = (row: RowFont): CSSProperties | undefined =>
  row.kind === "added"
    ? row.font.state
      ? undefined
      : addedStyle(row.font)
    : { fontFamily: row.font.family, fontStyle: row.font.italic ? "italic" : undefined }

/** The kit's tooltip delay (`TooltipTrigger`, 300 ms). */
const TIP_DELAY = 300

/** The 13 px triangle of a row whose font did not load (Studio `.k-fonterr`), hidden from assistive technology
 *  (the row is described by the foot). Its tooltip, the warning's first sentence, stands above it for the pointer
 *  over it: the kit's `TooltipTrigger`, opened by the pointer after its delay and placed on the triangle
 *  (`triggerRef`); the triangle does not take React Aria's focusable trigger props, which would make it a tab stop
 *  inside the option. */
function LostMark({ words }: { words: string }) {
  const mark = useRef<HTMLSpanElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [tip, setTip] = useState(false)
  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )
  return (
    <TooltipTrigger isOpen={tip} onOpenChange={setTip}>
      <span
        ref={mark}
        className="pk-fontlist-lost"
        aria-hidden="true"
        onPointerEnter={() => {
          clearTimeout(timer.current)
          timer.current = setTimeout(() => {
            setTip(true)
          }, TIP_DELAY)
        }}
        onPointerLeave={() => {
          clearTimeout(timer.current)
          setTip(false)
        }}
      >
        <Icon name="tri" />
      </span>
      <Tooltip triggerRef={mark} label={words} />
    </TooltipTrigger>
  )
}

/** A name cut at its end has the whole name as its tooltip (rd-cover-1 4.9.3), worked out as the pointer comes. */
export const tipWhenCut = (e: PointerEvent<HTMLElement>) => {
  const el = e.currentTarget
  const text = el.textContent ?? ""
  el.title = el.scrollWidth > el.clientWidth ? text : ""
}

/** A font's row: its name in its own face, 17 px, cut at its end when long; the tick on the title's font. A book's
 *  font that did not load (C19): the interface face and the triangle before the tick; `describedBy`: the foot. */
function FontRow({
  row,
  describedBy,
  words,
}: {
  row: RowFont
  describedBy?: string | undefined
  words: FontListProps["words"]
}) {
  const { name } = row.font
  const lost = row.kind === "added" && row.font.state ? row.font : undefined
  return (
    <ListBoxItem
      // React Aria's option does not pass `aria-describedby` on
      ref={(el: HTMLDivElement | null) => {
        if (describedBy === undefined) el?.removeAttribute("aria-describedby")
        else el?.setAttribute("aria-describedby", describedBy)
      }}
      id={name}
      textValue={name}
      className="pk-list-row pk-fontlist-row"
      style={rowStyle(row) ?? {}}
    >
      {({ isSelected }) => (
        <>
          <span className="pk-list-text" onPointerEnter={tipWhenCut}>
            {name}
          </span>
          {lost?.state ? <LostMark words={words(lost.state, lost.file).lead} /> : null}
          {isSelected ? <Icon name="tick" className="pk-list-tick" /> : null}
        </>
      )}
    </ListBoxItem>
  )
}

/** Whether an event came from the title's own row (a pick that changes nothing still closes the list). */
const onCurrent = (target: EventTarget) =>
  target instanceof Element && target.closest('[role="option"][aria-selected="true"]') !== null

/** The room the list has: from 8 px under the table's top to 10 px above the bar, less its padding. */
function useRoom(triggerRef: RefObject<HTMLElement | null>) {
  const [room, setRoom] = useState<number | undefined>(undefined)
  // after the bar's own ref is set (a list open at the start mounts before it)
  useEffect(() => {
    const bar = triggerRef.current
    const table = bar?.closest(".pk-frame-table")
    if (!bar || !table) return
    const measure = () => {
      const top = table.getBoundingClientRect().top + FONT_LIST_TOP
      setRoom(bar.getBoundingClientRect().top - FONT_LIST_GAP - top - PAD_Y)
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(table)
    return () => {
      watch.disconnect()
    }
  }, [triggerRef])
  return room
}

/** The rows' scrollport: a hairline at an edge only while rows lie beyond it. */
function useEdges(rows: RefObject<HTMLDivElement | null>) {
  const [edges, setEdges] = useState({ above: false, below: false })
  useEffect(() => {
    const el = rows.current
    if (!el) return
    const look = () => {
      const above = el.scrollTop > 0.5
      const below = el.scrollTop + el.clientHeight < el.scrollHeight - 0.5
      setEdges((e) => (e.above === above && e.below === below ? e : { above, below }))
    }
    look()
    el.addEventListener("scroll", look, { passive: true })
    const watch = new ResizeObserver(look)
    watch.observe(el)
    for (const child of el.children) watch.observe(child)
    return () => {
      el.removeEventListener("scroll", look)
      watch.disconnect()
    }
  }, [rows])
  return edges
}

/** The Title font list (Studio kit.css `.k-fonts`, `.k-font`, `.k-fontadd`; kit.js `fontList`): a layer 240 wide
 *  standing on the Cover bar with the search, the fonts this book uses and the others, each in its own face, the
 *  title's with the tick, then `Add a font file…`. The fonts take focus on the title's; ↑ ↓ move, Enter or a click
 *  picks and closes; Esc closes; focus goes back to `FontButton`. The book's added fonts (C16, `BookFontsContext`)
 *  stand last under `In this book`, each in its own face. C17: the last row (absent with `canAdd={false}`) opens a file
 *  input for one `.ttf` / `.otf` file and turns busy while it is read (after 120 ms); the font that comes in takes the focus; the list is
 *  as tall as its room and the rows between the search and the foot scroll. C18: a file that adds no font says why
 *  in a warning at the foot (`role="alert"`, the row's description; focus on the row) until the list closes or
 *  another file is chosen. C19: a book's font whose file did not load stands in the interface face with the
 *  triangle; while it is the title's, the foot says why (`role="note"`) under a refused file's alert. */
export function FontList({
  font,
  onFont,
  triggerRef,
  crossOffset,
  reader,
  foot,
  faces,
  added,
  words,
  canAdd = true,
}: FontListProps) {
  const [query, setQuery] = useState("")
  const exts = useId()
  const rows = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const room = useRoom(triggerRef)
  const edges = useEdges(rows)
  const landed = reader?.landed
  const seen = useRef(landed?.n ?? 0)
  const q = query.trim().toLowerCase()
  const has = (f: { name: string }) => f.name.toLowerCase().includes(q)
  const shown = faces.filter(has)
  const inBook: RowFont[] = [
    ...shown.filter((f) => f.inBook).map((f): RowFont => ({ kind: "built", font: f })),
    ...added.filter(has).map((f): RowFont => ({ kind: "added", font: f })),
  ]
  const more = shown.filter((f) => !f.inBook).map((f): RowFont => ({ kind: "built", font: f }))
  const busy = reader?.reading?.shown === true ? reader.reading.file : null
  // a file refused while the list is open (C18): the foot's alert, the row described by it and focused
  const refused = reader?.refused ?? null
  const warn = useId()
  // the title's font did not load (C19): the standing foot, a note the title's row is described by; a refused
  // file's alert takes its place until the list closes
  const lost = lostFont(added, font)
  const standing = lost?.state ? words(lost.state, lost.file) : null
  const note = useId()
  const describe = (r: RowFont) => (standing && !refused && r.font.name === font ? note : undefined)
  useEffect(() => {
    if (refused) add.current?.focus()
  }, [refused])

  // the title's row in view: when the list opens, when the title's font changes, when a font comes in
  useLayoutEffect(() => {
    rows.current?.querySelector('[role="option"][aria-selected="true"]')?.scrollIntoView({ block: "nearest" })
  }, [font, added.length])

  // a font that came in while the list is open takes the focus
  useEffect(() => {
    if (!landed || landed.n === seen.current) return
    seen.current = landed.n
    const el = rows.current
    if (!el) return
    // the collection may draw a new row a render later: watch for it until it stands
    const look = () => {
      const row = el.querySelector<HTMLElement>(`[role="option"][data-key="${CSS.escape(landed.name)}"]`)
      if (!row) return false
      row.scrollIntoView({ block: "nearest" })
      row.focus()
      return true
    }
    if (look()) return
    const watch = new MutationObserver(() => {
      if (look()) watch.disconnect()
    })
    watch.observe(el, { childList: true, subtree: true })
    return () => {
      watch.disconnect()
    }
  }, [landed])
  // the file dialog's Cancel: nothing changes, focus back on the row
  useEffect(() => {
    const input = file.current
    if (!input) return
    const back = () => {
      add.current?.focus()
    }
    input.addEventListener("cancel", back)
    return () => {
      input.removeEventListener("cancel", back)
    }
  }, [canAdd])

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
          <div className="pk-fontlist-body" style={room === undefined ? undefined : { maxHeight: room }}>
            <SearchField
              aria-label="Search fonts"
              placeholder="Search fonts"
              value={query}
              onChange={setQuery}
              className="pk-fontlist-search"
            />
            <div
              ref={rows}
              className="pk-fontlist-rows"
              data-above={edges.above || undefined}
              data-below={edges.below || undefined}
              onClickCapture={(e: MouseEvent) => {
                if (onCurrent(e.target)) close()
              }}
              onKeyDownCapture={(e: KeyboardEvent) => {
                if ((e.key === "Enter" || e.key === " ") && onCurrent(e.target)) close()
                // ↓ on the last font goes to `Add a font file…`
                if (canAdd && e.key === "ArrowDown" && e.target instanceof Element) {
                  const options = rows.current?.querySelectorAll('[role="option"]')
                  if (options && options[options.length - 1] === e.target) {
                    e.preventDefault()
                    e.stopPropagation()
                    add.current?.focus()
                  }
                }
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
                      <FontRow key={r.font.name} row={r} describedBy={describe(r)} words={words} />
                    ))}
                  </ListBoxSection>
                ) : null}
                {more.length > 0 ? (
                  <ListBoxSection title="More fonts">
                    {more.map((r) => (
                      <FontRow key={r.font.name} row={r} words={words} />
                    ))}
                  </ListBoxSection>
                ) : null}
              </ListBox>
            </div>
            <div className="pk-fontlist-foot">
              {canAdd ? (
                <>
                  <hr className="pk-fontlist-rule" />
                  <Button
                    ref={(el) => {
                      add.current = el
                      // `aria-busy` while busy: React Aria's Button does not pass it on
                      if (busy === null) el?.removeAttribute("aria-busy")
                      else el?.setAttribute("aria-busy", "true")
                    }}
                    className="pk-fontlist-add"
                    aria-label={busy === null ? "Add a font file" : `Adding ${busy}`}
                    {...(busy === null && { "aria-describedby": refused ? `${exts} ${warn}` : exts })}
                    isPending={busy !== null}
                    onPress={() => {
                      if (reader && !reader.reading) file.current?.click()
                    }}
                    onKeyDown={(e) => {
                      // ↑ on the button goes back to the last font; every other key goes on to the layer (Esc
                      // closes it: React Aria stops a handled key here otherwise)
                      if (e.key !== "ArrowUp") {
                        e.continuePropagation()
                        return
                      }
                      const options = rows.current?.querySelectorAll<HTMLElement>('[role="option"]')
                      options?.[options.length - 1]?.focus()
                    }}
                  >
                    {busy === null ? (
                      <>
                        <Icon name="plus" />
                        <span>Add a font file…</span>
                        <span id={exts}>.ttf, .otf</span>
                      </>
                    ) : (
                      <>
                        <Spinner />
                        <span>Adding…</span>
                        <span className="pk-fontlist-file">{busy}</span>
                      </>
                    )}
                  </Button>
                </>
              ) : null}
              {refused ? (
                <div className="pk-fontlist-warn">
                  <WarnBlock id={warn} role="alert" lead={refused.lead} rest={refused.rest} />
                </div>
              ) : standing ? (
                <div className="pk-fontlist-warn">
                  <WarnBlock id={note} role="note" lead={standing.lead} rest={standing.rest} />
                </div>
              ) : foot ? (
                <div className="pk-fontlist-warn">
                  <WarnBlock lead={foot.lead} rest={foot.rest} />
                </div>
              ) : null}
            </div>
            {canAdd ? (
              <input
                ref={file}
                type="file"
                accept=".ttf,.otf"
                hidden
                tabIndex={-1}
                onChange={(e) => {
                  const chosen = e.currentTarget.files?.[0]
                  e.currentTarget.value = ""
                  if (chosen) reader?.read(chosen)
                }}
              />
            ) : null}
            <p className="pk-fontlist-said" role="status">
              {reader?.said}
            </p>
          </div>
        )}
      </Dialog>
    </FloatingPopover>
  )
}
