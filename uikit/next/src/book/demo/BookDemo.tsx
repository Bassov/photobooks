import { useMemo, useState, type MouseEvent } from "react"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel } from "../../frame/demo/sampleBook"
import { back, withMode, type FrameStart } from "../../frame/demo/state"
import { useStatus } from "../../frame/demo/useStatus"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { STANDIN_INSETS, TableStandIn } from "../../frame/TableStandIn/TableStandIn"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import { LayoutPicker } from "../../ui/Toolbar/Toolbar"
import { LayoutThumb } from "../LayoutThumb/LayoutThumb"
import { PhotoInFrame } from "../PhotoInFrame/PhotoInFrame"
import { NO_CROP } from "../SpreadPaper/SpreadPaper"
import { SpreadOnTable } from "../SpreadOnTable/SpreadOnTable"
import { BOOK, type SampleBook } from "./book"
import { type ArrangeStart, useArrange } from "./useArrange"
import { type LayoutsStart, useLayouts } from "./useLayouts"

/** Where a scenario of the stage starts: rd-frame's mode and view, the spread on the table and, in Arrange, the
 *  photo selected and the crops; `moving` holds the status line of a photo moved in its frame (CR02); `hovered`
 *  a layout drawn under the pointer (LS01); `book` another sample book (LS02). */
export interface BookStart extends FrameStart, ArrangeStart, LayoutsStart {
  spread: number
  moving?: boolean
  book?: SampleBook
}

/** The status line while a photo moves in its frame (hand-off 4.4). */
export const MOVING = "The photo moves inside its frame. The frame stays where it is"
const MOVING_LINE = [MOVING] as const

/** rd-frame's frame, live, with the book in its table slot: the spread on the table above the bar under it, its
 *  photos selected, cropped, turned and removed in Arrange (`PhotoInFrame`), each step in the top bar's Undo.
 *  The switch changes the mode, Back goes to the whole book (rd-frame's stand-in until B2). */
export function BookDemo({ start }: { start: BookStart }) {
  const [s, setS] = useState<FrameStart>(start)
  const base = start.book ?? BOOK
  const spread = base.spreads[start.spread]
  const a = useArrange(spread, base.title, start)
  const line = useStatus(start.moving ? MOVING : null, MOVING_LINE)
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
  const selFrame = sel === null ? undefined : shown.frames[order.indexOf(sel)]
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

  // a click on a photo selects it; anywhere else on the table lets the selected one go
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar")) return
    const slot = e.target.closest<HTMLElement>('.pk-slot[data-kind="photo"]')
    a.select(slot ? (order[Number(slot.dataset.slot)] ?? null) : null)
  }

  return (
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
            status={line.status}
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
            <div className="pk-lays-move" data-moving={lay.moving ? "" : undefined}>
              <SpreadOnTable book={book} index={start.spread} crops={crops} onClick={onClick}>
                {sel !== null && photo && selFrame ? (
                  <PhotoInFrame
                    key={sel}
                    frame={selFrame}
                    crop={a.state.crops[sel]}
                    label={photo.alt}
                    on={a.on}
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
              </SpreadOnTable>
            </div>
          </Table>
        ) : (
          <TableStandIn view={s.view} />
        )
      }
    />
  )
}
