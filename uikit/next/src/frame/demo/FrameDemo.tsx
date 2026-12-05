import { useState } from "react"
import { EditorFrame } from "../EditorFrame/EditorFrame"
import { SpreadBar } from "../SpreadBar/SpreadBar"
import { TableStandIn } from "../TableStandIn/TableStandIn"
import { TopBar } from "../TopBar/TopBar"
import { pagerLabel, SAMPLE_BOOK } from "./sampleBook"
import { back, withMode, type FrameStart } from "./state"

/** The whole frame, live, from a scenario's starting state: the switch changes the mode, Back goes to the
 *  whole book. Content of the slots comes with the later items and stages. */
export function FrameDemo({ start }: { start: FrameStart }) {
  const [s, setS] = useState(start)
  const book = SAMPLE_BOOK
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
    />
  )
}
