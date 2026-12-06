import { useState } from "react"
import { EditorFrame } from "../EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK, SAMPLE_PHOTOS } from "../demo/sampleBook"
import { back, withMode, type FrameStart } from "../demo/state"
import { SpreadBar } from "../SpreadBar/SpreadBar"
import { TableStandIn } from "../TableStandIn/TableStandIn"
import { TopBar } from "../TopBar/TopBar"
import { TrayLine } from "../TrayLine/TrayLine"
import { Tray, type TrayStart } from "./Tray"

/** A scenario of the page `editor-shell-filmstrip` (spec 5): the frame's start, the tray's, and the book. */
export interface TrayScenarioStart {
  frame: FrameStart
  tray?: TrayStart
  /** Every photograph in a frame (`38 of 38 placed`). */
  allPlaced?: boolean
  /** The cover is on the table: the tray has no `Fill empty frames`. */
  cover?: boolean
}

/** The whole frame, live, with the tray in its slot: full in Arrange, one line in Design (`Show photos` goes back
 *  to Arrange). The frame's own parts as `FrameDemo` draws them. */
export function TrayFrameDemo({ start }: { start: TrayScenarioStart }) {
  const [s, setS] = useState(start.frame)
  const book = SAMPLE_BOOK
  const photos = start.allPlaced ? SAMPLE_PHOTOS.map((p) => ({ ...p, placed: true })) : SAMPLE_PHOTOS
  return (
    <EditorFrame
      mode={s.mode}
      view={s.view}
      bar={
        <TopBar
          view={s.view}
          mode={s.mode}
          title={book.title}
          size={book.size}
          pages={book.pages}
          onBack={() => setS(back)}
          onMode={(m) => setS((x) => withMode(x, m))}
        />
      }
      table={
        <>
          <TableStandIn view={s.view} />
          {s.view === "spread" ? <SpreadBar mode={s.mode} pager={pagerLabel(book.spread, book.pages)} /> : null}
        </>
      }
      tray={
        s.mode === "design" ? (
          <TrayLine photos={photos} onShow={() => setS((x) => withMode(x, "arrange"))} />
        ) : (
          <Tray photos={photos} folder={book.folder} cover={start.cover} {...start.tray} />
        )
      }
    />
  )
}
