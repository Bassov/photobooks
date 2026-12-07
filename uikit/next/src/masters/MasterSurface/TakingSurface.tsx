import { useState } from "react"
import type { Key } from "react-aria-components"
import { DESIGN_INSETS, DesignSurface, DesignTable } from "../../design/DesignSurface/DesignSurface"
import { panelStart } from "../../design/demo/spreadPanel"
import { type DesignSpread, SPREADS } from "../../design/demo/spreads"
import { DEFAULT_VIEWS, viewsFrom } from "../../design/demo/state"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import { gridOfMaster, type Master, numbersOn } from "../demo/masters"
import "./MasterSurface.css"

/** Whether the masters demo can show a spread in Design: the spreads rd-design has drawn (pages 7–8, 11–12). */
export const hasDesign = (index: number) => SPREADS[index] !== undefined

/** A spread as it stands under its master (rd-masters Spec 4.4: "what changes on a master shows at once on the
 *  spreads that take it"): a spread whose grid comes from its master draws the master's grid (pages 11–12; pages
 *  7–8 keep their Custom grid, rd-design 4.7); the master's page numbers leave with its switch; a spread with no
 *  master has none of its items. */
export function takenSpread(spread: DesignSpread, master: Master | undefined): DesignSpread {
  if (!master) return { ...spread, master: null, items: [] }
  const own = panelStart(spread).source === "custom"
  const items = spread.items
    .filter((it) => it.kind !== "number" || numbersOn(master))
    .map((it) => ({ ...it, tag: it.tag.replace(/A$/, master.letter) }))
  return { ...spread, grid: own ? spread.grid : gridOfMaster(master), items }
}

export interface TakingSurfaceProps {
  /** The spread's index in the book (one `hasDesign` admits). */
  index: number
  /** The master the spread takes (undefined: `None`). */
  master: Master | undefined
  /** The top bar's back: the whole book. */
  onBack: () => void
}

/** A spread of the masters demo opened in Design from the whole book: rd-design's surface as it is (its grid, the
 *  master's items, the frames at rest) on the Design table, with the spread's pager. Editing its frames is
 *  rd-design's demo; here it shows what the master gives it. */
export function TakingSurface({ index, master, onBack }: TakingSurfaceProps) {
  const [views, setViews] = useState<Iterable<Key>>(() => new Set<Key>(DEFAULT_VIEWS))
  const base = SPREADS[index]
  if (!base) return null
  const spread = takenSpread(base, master)
  const book = SAMPLE_BOOK
  return (
    <div className="pk-master-edit pk-master-taking" data-spread={spread.pages}>
      <EditorFrame
        mode="design"
        view="spread"
        bar={
          <TopBar
            view="spread"
            mode="design"
            title={book.title}
            size={book.size}
            pages={book.pages}
            onBack={onBack}
          />
        }
        table={
          <DesignTable pages={spread.pages}>
            <Table
              insets={DESIGN_INSETS}
              statusTop={12}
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
              <DesignSurface spread={spread} view={viewsFrom(views)} />
            </Table>
          </DesignTable>
        }
      />
    </div>
  )
}
