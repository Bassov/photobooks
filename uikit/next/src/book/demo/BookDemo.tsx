import { useState } from "react"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel } from "../../frame/demo/sampleBook"
import { back, withMode, type FrameStart } from "../../frame/demo/state"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { TableStandIn } from "../../frame/TableStandIn/TableStandIn"
import { TopBar } from "../../frame/TopBar/TopBar"
import { SpreadOnTable } from "../SpreadOnTable/SpreadOnTable"
import { BOOK } from "./book"

/** Where a scenario of the stage starts: rd-frame's mode and view, and the spread on the table. */
export interface BookStart extends FrameStart {
  spread: number
}

/** rd-frame's frame, live, with the book in its table slot: the spread on the table above the bar under it.
 *  The switch changes the mode, Back goes to the whole book (rd-frame's stand-in until B2). */
export function BookDemo({ start }: { start: BookStart }) {
  const [s, setS] = useState<FrameStart>(start)
  const spread = BOOK.spreads[start.spread]
  return (
    <EditorFrame
      mode={s.mode}
      view={s.view}
      bar={
        <TopBar
          view={s.view}
          mode={s.mode}
          title={BOOK.title}
          size={BOOK.size}
          pages={BOOK.pages}
          onBack={() => setS(back)}
          onMode={(m) => setS((x) => withMode(x, m))}
        />
      }
      table={
        s.view === "spread" && spread ? (
          <>
            <SpreadOnTable book={BOOK} index={start.spread} />
            <SpreadBar mode={s.mode} pager={pagerLabel(spread.pages, BOOK.pages)} />
          </>
        ) : (
          <TableStandIn view={s.view} />
        )
      }
    />
  )
}
