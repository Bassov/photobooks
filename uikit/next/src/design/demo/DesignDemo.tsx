import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import { DESIGN_INSETS, DESIGN_SIZE, DesignSurface, DesignTable, RULER_INSETS } from "../DesignSurface/DesignSurface"
import { Rulers } from "../Rulers/Rulers"
import { spreadAt } from "./spreads"
import { type DesignStart, viewsFrom } from "./state"
import { useDrag } from "./useDrag"
import { useGuides } from "./useGuides"
import { useLock } from "./useLock"
import { useSelection } from "./useSelection"
import { useViews } from "./useViews"

/** Design, live, from a scenario's start: the frame in Design on a spread, the surface in its table slot under
 *  rd-frame's camera, the Design bar over it, frames selected by a press and moved by the arrows; the four view
 *  switches (kept for the scenario under `memo`), the rulers and the guides (D2), the locked and the turned frames
 *  (D6: `Ctrl L`, the angles the scenario gives). The inspector slot stays empty
 *  until D9; the tray until D18. */
export function DesignDemo({ start, memo }: { start: DesignStart; memo?: string }) {
  const [views, setViews] = useViews(start, memo)
  const spread = spreadAt(start.spread)
  const sel = useSelection(start, spread)
  const view = viewsFrom(views)
  const guides = useGuides(start, spread)
  const lock = useLock(start, sel.selected, sel.setFrames)
  const drag = useDrag({
    start,
    spread,
    views: view,
    frames: sel.frames,
    setFrames: sel.setFrames,
    selected: sel.selected,
    guides: guides.guides,
    locked: lock.locked,
    onLocked: lock.stopped,
  })
  const rulers = view.has("rulers")
  const book = SAMPLE_BOOK
  return (
    <EditorFrame
      mode="design"
      view="spread"
      bar={<TopBar view="spread" mode="design" title={book.title} size={book.size} pages={book.pages} />}
      table={
        <DesignTable
          pages={spread.pages}
          onPress={sel.press}
          onGrab={drag.grab}
          onGuide={view.has("guides") ? guides.grab : undefined}
          hand={guides.hand}
        >
          <Table
            insets={rulers ? RULER_INSETS : DESIGN_INSETS}
            statusTop={rulers ? 34 : 12}
            status={lock.status ?? guides.status}
            bars={
              <>
                {rulers ? <Rulers spreadW={DESIGN_SIZE.w} /> : null}
                <SpreadBar
                  mode="design"
                  pager={pagerLabel(spread.pages, book.pages)}
                  zoom={<ZoomItem />}
                  views={views}
                  onViews={setViews}
                />
              </>
            }
          >
            <DesignSurface
              spread={spread}
              view={view}
              frames={sel.frames}
              selected={sel.selected}
              hover={drag.dragging || guides.hand ? null : sel.hover}
              onHover={sel.setHover}
              snap={drag.snap}
              handles={drag.held}
              guides={guides.guides}
              locked={lock.locked}
              angles={lock.angles}
            />
          </Table>
        </DesignTable>
      }
    />
  )
}
