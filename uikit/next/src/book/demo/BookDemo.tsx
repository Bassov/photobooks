import { type CSSProperties, useCallback, useMemo, useState, type MouseEvent, type PointerEvent } from "react"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { back, withMode, type FrameStart } from "../../frame/demo/state"
import { useStatus } from "../../frame/demo/useStatus"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { STANDIN_INSETS, TableStandIn } from "../../frame/TableStandIn/TableStandIn"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import "../../frame/TopBar/WindowScenario.css"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { Flatplan } from "../Flatplan/Flatplan"
import { LayoutPicker } from "../../ui/Toolbar/Toolbar"
import { CaptionField } from "../CaptionField/CaptionField"
import { LayoutThumb } from "../LayoutThumb/LayoutThumb"
import { PhotoInFrame } from "../PhotoInFrame/PhotoInFrame"
import { NO_CROP } from "../SpreadPaper/SpreadPaper"
import { SpreadOnTable } from "../SpreadOnTable/SpreadOnTable"
import { BOOK, type Photo, type SampleBook } from "./book"
import { Carried } from "../Carried/Carried"
import { type ArrangeStart, useArrange } from "./useArrange"
import { type CarryFrom, type CarryStart, type CarryTarget, useCarry } from "./useCarry"
import { type LayoutsStart, useLayouts } from "./useLayouts"

/** Where a scenario of the stage starts: rd-frame's mode and view, the spread on the table and, in Arrange, the
 *  photo selected, the crops and captions, Caption or Replace on; `moving` holds the status line of a photo moved
 *  in its frame (CR02); `hovered` a layout drawn under the pointer (LS01); `book` another sample book (LS02, WB09);
 *  `window` the frame in a narrow window on the stage (WB08); `carry` something held over a frame (DP03, DP06). */
export interface BookStart extends FrameStart, ArrangeStart, LayoutsStart {
  spread: number
  moving?: boolean
  carry?: CarryStart
  book?: SampleBook
  window?: 1024
  /** A spread opened from elsewhere in the book (the Endpaper screen's pager): its Back is the whole book, not
   *  rd-frame's stand-in. */
  wholeBook?: boolean
}

/** The status line while a photo moves in its frame (hand-off 4.4). */
export const MOVING = "The photo moves inside its frame. The frame stays where it is"
const MOVING_LINE = [MOVING] as const

/** The status line while Replace is on (rd-frame hand-off 4.1, Studio `03e`). */
const REPLACING = {
  text: (
    <>
      Click a photo in the tray for this frame. <b>Esc</b> keeps this one
    </>
  ),
  id: -1,
}

/** The toasts of a caption (hand-off 4.5). */
const CAPTION_REMOVED = "Caption removed"
const NO_ROOM = "No room for a caption in this layout. Try Shuffle."

/** The book's id of a tray photo: the sample tray numbers the series `salt-water`. */
const bookId = (trayId: string) => `salt-water/${trayId}`

/** The toast after several photos are dropped on a frame (spec 4.3: it counts what was added). */
const addedToast = (added: number, carried: number) =>
  added === carried
    ? `${String(added)} photos added`
    : `${String(added)} of ${String(carried)} photos added. The rest stay in the tray`

/** rd-frame's frame, live, with the book in its table slot: the whole book, or the spread on the table above the
 *  bar under it, its photos selected, cropped, turned, removed, replaced through the tray and captioned in Arrange,
 *  each step in the top bar's Undo; the tray in its slot. A click on a spread of the whole book opens it, the
 *  switch changes the mode, Back goes to the whole book. A scenario that starts on a spread keeps rd-frame's
 *  stand-in for the whole book (B1's check of PW01 pins it). Another spread opens in a fresh frame (`BookDemo`). */
function BookFrame({
  start,
  wholeBook,
  onOpen,
}: {
  start: BookStart
  wholeBook: boolean
  onOpen: (index: number) => void
}) {
  const [s, setS] = useState<FrameStart>(start)
  const base = start.book ?? BOOK
  const spread = base.spreads[start.spread]
  const a = useArrange(spread, base.title, start)
  const line = useStatus(start.moving ? MOVING : null, MOVING_LINE)
  const [queue] = useState(() => new ToastQueue())
  const trayH = useTrayHeight(s.mode)
  const tray = useMemo(
    () => SAMPLE_PHOTOS.map((p) => ({ ...p, placed: a.state.placed[bookId(p.id)] ?? p.placed })),
    [a.state.placed],
  )
  const arrange = s.mode === "arrange"
  const lay = useLayouts(spread, arrange && s.view === "spread", start, a.letGo)
  // on its own layout the spread keeps each photo's frame; on another the photos fill the frames in order
  const shown = lay.shown
  const order = useMemo(
    () =>
      shown.id === spread.layout.id
        ? a.state.photos.map((_, i) => i)
        : a.state.photos.flatMap((p, i) => (p ? [i] : [])),
    [shown, spread.layout.id, a.state.photos],
  )
  const crops = useMemo(
    () => shown.frames.map((_, k) => a.state.crops[order[k] ?? -1] ?? NO_CROP),
    [shown, order, a.state.crops],
  )
  const book = useMemo<SampleBook>(() => {
    const photos = shown.frames.map((_, k) => a.state.photos[order[k] ?? -1] ?? null)
    return { ...base, spreads: base.spreads.map((x, i) => (i === start.spread ? { ...x, layout: shown, photos } : x)) }
  }, [base, shown, order, a.state.photos, start.spread])
  const sel = arrange && a.selected !== null ? a.selected : null
  const photo = sel === null ? null : a.state.photos[sel]
  const on = sel === null ? null : a.on
  const selFrame = sel === null ? undefined : shown.frames[order.indexOf(sel)]
  // the caption being typed is the field's, not the paper's; the paper's captions go by frame
  const captions = useMemo(
    () => shown.frames.map((_, k) => {
      const i = order[k] ?? -1
      return on === "caption" && i === sel ? "" : (a.state.captions[i] ?? "")
    }),
    [shown, order, a.state.captions, on, sel],
  )
  const layouts = (
    <LayoutPicker
      aria-label="Layouts for this spread"
      selectedKey={lay.kept}
      onSelectionChange={(k) => lay.keep(String(k))}
    >
      {lay.fitting.map((l) => (
        <LayoutThumb key={l.id} layout={l} forced={lay.forced === l.id} onHover={lay.hover} />
      ))}
    </LayoutPicker>
  )

  // a click on a photo selects it; a double click on a caption edits it; anywhere else lets the selected one go
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar, .pk-capfield")) return
    const slot = e.target.closest<HTMLElement>('.pk-slot[data-kind="photo"], .pk-caption')
    const i = slot ? (order[Number(slot.dataset.slot)] ?? null) : null
    a.select(i)
    if (i !== null && e.detail >= 2 && slot?.classList.contains("pk-caption")) a.setOn("caption")
  }

  // Replace on: the tile clicked takes the frame (a placed one swaps), Replace goes off
  const choose = (id: string) => {
    const t = tray.find((p) => p.id === id)
    if (!t) return
    const onSpread = a.state.photos.find((p) => p?.id === bookId(id))
    const chosen: Photo = onSpread ?? { id: bookId(id), src: t.src, alt: t.alt, focus: { x: 0.5, y: 0.5 } }
    a.replace(chosen, t.placed)
  }

  // carrying (hand-off 4.3): a tile, the tiles picked or a frame's photo onto a frame; a frame's photo onto the tray
  const photoOfTile = (id: string) => {
    const t = tray.find((p) => p.id === id)
    if (!t) return null
    const onSpread = a.state.photos.find((p) => p?.id === bookId(id))
    return { t, photo: onSpread ?? { id: bookId(id), src: t.src, alt: t.alt, focus: { x: 0.5, y: 0.5 } } }
  }
  // the photo index of frame `k` of the layout shown; an empty frame past the photos takes the first free index
  const indexOf = (k: number) =>
    order[k] ?? a.state.photos.findIndex((p, j) => p === null && !order.includes(j))
  const carry = useCarry(start.carry, {
    photosOf: (from: CarryFrom) => {
      if (from.kind === "tray") {
        const ts = from.ids.flatMap((id) => photoOfTile(id)?.t ?? [])
        const first = ts[0]
        return first ? { photos: ts.map((t) => ({ src: t.src })), ratio: first.ratio } : null
      }
      const p = a.state.photos[indexOf(from.frame)]
      if (!p) return null
      return { photos: [{ src: p.src }], ratio: tray.find((t) => bookId(t.id) === p.id)?.ratio ?? 1.5 }
    },
    onLift: a.letGo,
    onDrop: (from: CarryFrom, target: CarryTarget) => {
      if (from.kind === "frame") {
        const i = indexOf(from.frame)
        if (target.kind === "tray") a.takeOut(i)
        else a.swap(i, indexOf(target.frame))
        return
      }
      if (target.kind !== "frame") return
      const list = from.ids.flatMap((id) => {
        const got = photoOfTile(id)
        return got ? [{ photo: got.photo, placedElsewhere: got.t.placed }] : []
      })
      const added = a.place(indexOf(target.frame), list)
      if (list.length > 1) queue.add({ text: addedToast(added, list.length) })
    },
  })
  const onPressFrame = (e: PointerEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar, .pk-capfield")) return
    const slot = e.target.closest<HTMLElement>('.pk-ontable-paper .pk-slot[data-kind="photo"]')
    if (!slot) return
    // no text selection while it is carried
    if (e.pointerType === "mouse") e.preventDefault()
    carry.press(e, { kind: "frame", frame: Number(slot.dataset.slot) }, slot)
  }
  const hand = carry.hand

  // a scenario's draft is in the field the first time it opens
  const [draft, setDraft] = useState(start.draft)
  const { setOn, caption, undo } = a
  const onCaption = (text: string | null) => {
    setDraft(undefined)
    setOn(null)
    if (text === null || sel === null || !caption(sel, text)) return
    queue.add({ text: CAPTION_REMOVED, action: { label: "Undo", onAction: undo } })
  }
  const onNoRoom = useCallback(() => {
    setOn(null)
    queue.add({ text: NO_ROOM })
  }, [setOn, queue])

  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[s.view])}px` } as CSSProperties
  return (
    <>
      <EditorFrame
        mode={s.mode}
        view={s.view}
        bar={
          <BarStartContext.Provider value={{ saving: a.bar.version ? "unsaved" : "saved", history: a.bar.history }}>
            <TopBar
              key={a.bar.version}
              view={s.view}
              mode={s.mode}
              title={base.title}
              size={base.size}
              pages={base.pages}
              onBack={() => setS(back)}
              onMode={(m) => setS((x) => withMode(x, m))}
            />
          </BarStartContext.Provider>
        }
        table={
          s.view === "spread" && spread ? (
            <Table
              insets={STANDIN_INSETS}
              camera={false}
              status={on === "replace" ? REPLACING : (carry.status ?? line.status)}
              bars={
                <SpreadBar
                  mode={s.mode}
                  pager={pagerLabel(spread.pages, base.pages)}
                  onShuffle={lay.shuffle}
                  shuffleOff={lay.fitting.length < 2}
                  layouts={layouts}
                />
              }
            >
              <div className="pk-lays-move" data-moving={lay.moving ? "" : undefined} onPointerDown={onPressFrame}>
                <SpreadOnTable book={book} index={start.spread} crops={crops} captions={captions} onClick={onClick}>
                  {sel !== null && photo && selFrame ? (
                    <PhotoInFrame
                      key={sel}
                      frame={selFrame}
                      crop={a.state.crops[sel]}
                      label={photo.alt}
                      on={on}
                    onOnChange={a.setOn}
                    onZoom={a.zoom}
                    onMove={a.move}
                    onMoved={a.moved}
                    onGesture={line.onDrag}
                    onRotate={a.rotate}
                    onRemove={a.remove}
                    onLetGo={a.letGo}
                  />
                ) : null}
                  {sel !== null && photo && selFrame && on === "caption" ? (
                    <CaptionField
                      key={`caption-${String(sel)}`}
                      frame={selFrame}
                      value={draft ?? a.state.captions[sel] ?? ""}
                      onDone={onCaption}
                      onNoRoom={onNoRoom}
                    />
                  ) : null}
                </SpreadOnTable>
              </div>
            </Table>
          ) : wholeBook && s.view === "book" ? (
            <Flatplan
              book={book}
              onOpen={(i) => {
                if (i === start.spread) setS({ mode: "arrange", view: "spread" })
                else onOpen(i)
              }}
            />
          ) : (
            <TableStandIn view={s.view} />
          )
        }
        tray={
          arrange ? (
            <Tray
              photos={tray}
              folder={SAMPLE_BOOK.folder}
              onChoose={on === "replace" ? choose : undefined}
              onCarry={(e, ids, tile) => {
                carry.press(e, { kind: "tray", ids }, tile)
              }}
              sources={hand?.from.kind === "tray" ? hand.from.ids : undefined}
            />
          ) : (
            <TrayLine photos={tray} onShow={() => setS((x) => withMode(x, "arrange"))} />
          )
        }
      />
      <ToastRegion queue={queue} style={region} />
      {hand ? (
        <Carried
          photos={hand.photos}
          x={hand.x}
          y={hand.y}
          width={hand.width}
          height={hand.height}
          grow={hand.grow}
          back={hand.back}
          onBack={carry.settled}
        />
      ) : null}
    </>
  )
}

/** The stage's demo from a scenario's start. On the whole book a click on a spread opens it: the frame starts
 *  again on that spread in Arrange, with the scenario's book. `window` puts the frame in a window of that width
 *  × 768 on the stage, as rd-frame's A10 does, so its width rules and the whole book's columns apply. */
export function BookDemo({ start }: { start: BookStart }) {
  const [opened, setOpened] = useState<{ spread: number; n: number } | null>(null)
  const wholeBook = start.view === "book" || start.wholeBook === true
  const at: BookStart = opened
    ? { mode: "arrange", view: "spread", spread: opened.spread, ...(start.book ? { book: start.book } : {}) }
    : start
  const frame = (
    <BookFrame
      key={opened?.n ?? 0}
      start={at}
      wholeBook={wholeBook}
      onOpen={(spread) => {
        setOpened((o) => ({ spread, n: (o?.n ?? 0) + 1 }))
      }}
    />
  )
  if (!start.window) return frame
  return (
    <div className="pk-frame-stage">
      <div className="pk-frame-win" style={{ width: start.window }} data-width={start.window}>
        {frame}
      </div>
    </div>
  )
}
