import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import { DESIGN_INSETS, DESIGN_SIZE, DesignSurface, DesignTable, RULER_INSETS } from "../DesignSurface/DesignSurface"
import { Rulers } from "../Rulers/Rulers"
import { FramePanel } from "./FramePanel"
import { withMm } from "./inspector"
import { spreadAt } from "./spreads"
import { angleOf, type DesignStart, viewsFrom } from "./state"
import { useDrag } from "./useDrag"
import { useGuides } from "./useGuides"
import { useHistory } from "./useHistory"
import { useLock } from "./useLock"
import { useSelection } from "./useSelection"
import { useTurn } from "./useTurn"
import { useViews } from "./useViews"

/** Design, live, from a scenario's start: the frame in Design on a spread, the surface in its table slot under
 *  rd-frame's camera, the Design bar over it, frames selected by a press and moved by the arrows; the four view
 *  switches (kept for the scenario under `memo`), the rulers and the guides (D2), the locked and the turned frames
 *  (D6: `Ctrl L`, the angles the scenario gives), turning from the page with its step of Undo (D23). With one photo
 *  frame selected the inspector shows its panel, whose X, Y, W, H and Angle run with the page; otherwise its slot
 *  stays empty. The tray's slot stays empty until D18. */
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
  const book = SAMPLE_BOOK
  const history = useHistory(book.title)
  const turn = useTurn({
    start,
    frames: sel.frames,
    selected: sel.selected,
    locked: lock.locked,
    held: drag.held,
    onClick: sel.press,
    push: history.push,
  })
  const rulers = view.has("rulers")
  const one = sel.selected.length === 1 ? sel.frames.find((f) => f.id === sel.selected[0]) : undefined
  return (
    <EditorFrame
      mode="design"
      view="spread"
      bar={
        <BarStartContext.Provider
          value={{ saving: history.bar.version ? "unsaved" : "saved", history: history.bar.history }}
        >
          <TopBar
            key={history.bar.version}
            view="spread"
            mode="design"
            title={book.title}
            size={book.size}
            pages={book.pages}
          />
        </BarStartContext.Provider>
      }
      table={
        <DesignTable
          pages={spread.pages}
          onPress={sel.press}
          onGrab={drag.grab}
          onGuide={view.has("guides") ? guides.grab : undefined}
          hand={guides.hand}
          turn={turn}
        >
          <Table
            insets={rulers ? RULER_INSETS : DESIGN_INSETS}
            statusTop={rulers ? 34 : 12}
            status={turn.status ?? lock.status ?? guides.status}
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
              hover={drag.dragging || guides.hand || turn.place || turn.turning ? null : sel.hover}
              onHover={sel.setHover}
              snap={drag.snap}
              handles={drag.held}
              guides={guides.guides}
              locked={lock.locked}
              angles={turn.angles}
              pointers={turn.pointers}
            />
          </Table>
        </DesignTable>
      }
      inspector={
        one?.kind === "photo" ? (
          <FramePanel
            spread={spread}
            frames={sel.frames}
            frame={one}
            angle={angleOf(turn.angles, one.id)}
            onAngle={(v) => {
              turn.setAngles((a) => ({ ...a, [one.id]: v }))
            }}
            onMm={(k, v) => {
              sel.setFrames((fs) => fs.map((f) => (f.id === one.id ? withMm(f, k, v) : f)))
            }}
            locked={lock.locked.has(one.id)}
            onLocked={(on) => {
              lock.setLocked((l) => {
                const next = new Set(l)
                if (on) next.add(one.id)
                else next.delete(one.id)
                return next
              })
            }}
          />
        ) : null
      }
    />
  )
}
