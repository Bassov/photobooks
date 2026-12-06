import { useState } from "react"
import type { Key } from "react-aria-components"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import { DESIGN_INSETS, DesignSurface, DesignTable } from "../DesignSurface/DesignSurface"
import { spreadAt } from "./spreads"
import { type DesignStart, viewsFrom } from "./state"
import { useDrag } from "./useDrag"
import { useSelection } from "./useSelection"

/** Design, live, from a scenario's start: the frame in Design on a spread, the surface in its table slot under
 *  rd-frame's camera, the Design bar over it, frames selected by a press and moved by the arrows. The inspector slot stays empty until D9; the tray until D18. */
export function DesignDemo({ start }: { start: DesignStart }) {
  const [views, setViews] = useState<Set<Key>>(() => new Set(start.views))
  const spread = spreadAt(start.spread)
  const sel = useSelection(start, spread)
  const view = viewsFrom(views)
  const drag = useDrag({ start, spread, views: view, frames: sel.frames, setFrames: sel.setFrames, selected: sel.selected })
  const book = SAMPLE_BOOK
  return (
    <EditorFrame
      mode="design"
      view="spread"
      bar={<TopBar view="spread" mode="design" title={book.title} size={book.size} pages={book.pages} />}
      table={
        <DesignTable pages={spread.pages} onPress={sel.press} onGrab={drag.grab}>
          <Table
            insets={DESIGN_INSETS}
            statusTop={views.has("rulers") ? 34 : 12}
            bars={
              <SpreadBar
                mode="design"
                pager={pagerLabel(spread.pages, book.pages)}
                zoom={<ZoomItem />}
                views={views}
                onViews={setViews}
              />
            }
          >
            <DesignSurface
              spread={spread}
              view={view}
              frames={sel.frames}
              selected={sel.selected}
              hover={drag.dragging ? null : sel.hover}
              onHover={sel.setHover}
              snap={drag.caught}
            />
          </Table>
        </DesignTable>
      }
    />
  )
}
