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
import { PhotoInFrame } from "../PhotoInFrame/PhotoInFrame"
import { SpreadOnTable } from "../SpreadOnTable/SpreadOnTable"
import { BOOK, type SampleBook } from "./book"
import { type ArrangeStart, useArrange } from "./useArrange"

/** Where a scenario of the stage starts: rd-frame's mode and view, the spread on the table and, in Arrange, the
 *  photo selected and the crops; `moving` holds the status line of a photo moved in its frame (CR02). */
export interface BookStart extends FrameStart, ArrangeStart {
  spread: number
  moving?: boolean
}

/** The status line while a photo moves in its frame (hand-off 4.4). */
export const MOVING = "The photo moves inside its frame. The frame stays where it is"
const MOVING_LINE = [MOVING] as const

/** rd-frame's frame, live, with the book in its table slot: the spread on the table above the bar under it, its
 *  photos selected, cropped, turned and removed in Arrange (`PhotoInFrame`), each step in the top bar's Undo.
 *  The switch changes the mode, Back goes to the whole book (rd-frame's stand-in until B2). */
export function BookDemo({ start }: { start: BookStart }) {
  const [s, setS] = useState<FrameStart>(start)
  const spread = BOOK.spreads[start.spread]
  const a = useArrange(spread, BOOK.title, start)
  const line = useStatus(start.moving ? MOVING : null, MOVING_LINE)
  const book = useMemo<SampleBook>(
    () => ({ ...BOOK, spreads: BOOK.spreads.map((x, i) => (i === start.spread ? { ...x, photos: a.state.photos } : x)) }),
    [a.state.photos, start.spread],
  )
  const arrange = s.mode === "arrange"
  const sel = arrange && a.selected !== null ? a.selected : null
  const photo = sel === null ? null : a.state.photos[sel]

  // a click on a photo selects it; anywhere else on the table lets the selected one go
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!arrange || !(e.target instanceof Element) || e.target.closest(".pk-pif, .pk-pbar")) return
    const slot = e.target.closest<HTMLElement>('.pk-slot[data-kind="photo"]')
    a.select(slot ? Number(slot.dataset.slot) : null)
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
            status={line.status}
            bars={<SpreadBar mode={s.mode} pager={pagerLabel(spread.pages, BOOK.pages)} />}
          >
            <SpreadOnTable book={book} index={start.spread} crops={a.state.crops} onClick={onClick}>
              {sel !== null && photo ? (
                <PhotoInFrame
                  key={sel}
                  frame={spread.layout.frames[sel]}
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
          </Table>
        ) : (
          <TableStandIn view={s.view} />
        )
      }
    />
  )
}
