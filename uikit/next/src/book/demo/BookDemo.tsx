import { type CSSProperties, useCallback, useMemo, useState, type MouseEvent } from "react"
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
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { CaptionField } from "../CaptionField/CaptionField"
import { PhotoInFrame } from "../PhotoInFrame/PhotoInFrame"
import { SpreadOnTable } from "../SpreadOnTable/SpreadOnTable"
import { BOOK, type Photo, type SampleBook } from "./book"
import { type ArrangeStart, useArrange } from "./useArrange"

/** Where a scenario of the stage starts: rd-frame's mode and view, the spread on the table and, in Arrange, the
 *  photo selected, the crops and captions, Caption or Replace on; `moving` holds the status line of a photo moved
 *  in its frame (CR02). */
export interface BookStart extends FrameStart, ArrangeStart {
  spread: number
  moving?: boolean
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

/** rd-frame's frame, live, with the book in its table slot: the spread on the table above the bar under it, its
 *  photos selected, cropped, turned, removed, replaced through the tray and captioned in Arrange, each step in the
 *  top bar's Undo; the tray in its slot. The switch changes the mode, Back goes to the whole book (rd-frame's
 *  stand-in until B2). */
export function BookDemo({ start }: { start: BookStart }) {
  const [s, setS] = useState<FrameStart>(start)
  const spread = BOOK.spreads[start.spread]
  const a = useArrange(spread, BOOK.title, start)
  const line = useStatus(start.moving ? MOVING : null, MOVING_LINE)
  const [queue] = useState(() => new ToastQueue())
  const trayH = useTrayHeight(s.mode)
  const book = useMemo<SampleBook>(
    () => ({ ...BOOK, spreads: BOOK.spreads.map((x, i) => (i === start.spread ? { ...x, photos: a.state.photos } : x)) }),
    [a.state.photos, start.spread],
  )
  const tray = useMemo(
    () => SAMPLE_PHOTOS.map((p) => ({ ...p, placed: a.state.placed[bookId(p.id)] ?? p.placed })),
    [a.state.placed],
  )
  const arrange = s.mode === "arrange"
  const sel = arrange && a.selected !== null ? a.selected : null
  const photo = sel === null ? null : a.state.photos[sel]
  const on = sel === null ? null : a.on
  // the caption being typed is the field's, not the paper's
  const captions = on === "caption" ? a.state.captions.map((c, i) => (i === sel ? "" : c)) : a.state.captions

  // a click on a photo selects it; a double click on a caption edits it; anywhere else lets the selected one go
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar, .pk-capfield")) return
    const slot = e.target.closest<HTMLElement>('.pk-slot[data-kind="photo"], .pk-caption')
    const i = slot ? Number(slot.dataset.slot) : null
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
              title={BOOK.title}
              size={BOOK.size}
              pages={BOOK.pages}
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
              status={on === "replace" ? REPLACING : line.status}
              bars={<SpreadBar mode={s.mode} pager={pagerLabel(spread.pages, BOOK.pages)} />}
            >
              <SpreadOnTable
                book={book}
                index={start.spread}
                crops={a.state.crops}
                captions={captions}
                onClick={onClick}
              >
                {sel !== null && photo ? (
                  <PhotoInFrame
                    key={sel}
                    frame={spread.layout.frames[sel]}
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
                {sel !== null && photo && on === "caption" ? (
                  <CaptionField
                    key={`caption-${String(sel)}`}
                    frame={spread.layout.frames[sel]}
                    value={draft ?? a.state.captions[sel] ?? ""}
                    onDone={onCaption}
                    onNoRoom={onNoRoom}
                  />
                ) : null}
              </SpreadOnTable>
            </Table>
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
            />
          ) : (
            <TrayLine photos={tray} onShow={() => setS((x) => withMode(x, "arrange"))} />
          )
        }
      />
      <ToastRegion queue={queue} style={region} />
    </>
  )
}
