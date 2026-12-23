import { Fragment, useSyncExternalStore, type ReactNode } from 'react'
import { pageLabel } from '../../../core'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  getSpreadPaintSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { PaperBox, Slot } from '../../kitBook'
import { DesignTable } from '../../kitDesign'
import type { Insets } from '../../kitFrame'
import { designTable, spreadBox } from '../frame/place'
import { TableArea } from '../frame/TableArea'
import { Paper } from '../paper/Paper'
import { sideOf } from '../paper/usePaper'
import { useView } from '../state/view'
import { DesignBar } from './DesignBar'
import { PanelHost, type PanelHostProps } from './PanelHost'
import { DesignStatus } from './photo/DesignStatus'
import { layerFrames, useBarTool, useViews } from './designView'
import { Crop } from './slots/Crop'
import { Grid } from './slots/Grid'
import { Guides } from './slots/Guides'
import { MasterItems } from './slots/MasterItems'
import { Menu } from './slots/Menu'
import { SelectLayer } from './select/SelectLayer'
import { usePress } from './select/usePress'
import { Select } from './slots/Select'
import { Typing } from './slots/Typing'
import { useCrop } from './state/crop'
import { useHeld } from './state/held'
import { useTyping } from './state/typing'

export interface DesignHostProps {
  /** The spread (or, wave 4, the master) on the table; default the view's. */
  spreadId?: string | undefined
  /** Above the table (wave 4's "Editing master" band). */
  band?: ReactNode
  /** In place of Design's bar (wave 4's master bar). */
  bar?: ReactNode
  /** What floats over the table and does not move with the view (the editor's `TableArea` `over`). */
  over?: ReactNode
  /** The panel with nothing picked, in place of the Spread panel (wave 4's master panel). */
  panelRest?: ReactNode
  /** A panel's header words, in place of the kit's (wave 4). */
  headerOf?: PanelHostProps['headerOf']
  /** The table's name in place of the spread's pages (wave 4: `Master A`). */
  pages?: string | undefined
  /** On the paper over the grid, under every frame (wave 4's page-number chips). */
  onPaper?: ReactNode
  /** Room the table's fit keeps clear, in place of Design's (the kit's `DESIGN_INSETS`, `RULER_INSETS` with the
   *  rulers on; wave 4: the kit's `MASTER_INSETS`). */
  insets?: Insets | undefined
}

/**
 * Design's table (Spec rd-prod-w3 §4, §6 P22a): the kit's `DesignTable` around P09b's table and camera; under the
 * camera the kit's `Layers` over the product's `Paper` at the spread's 100 % box; Design's bar under the spread.
 * The wave's slots stand in until their items replace them. The picked frames, the press and their lines are
 * Select's (P23a): `usePress` on the table, `SelectLayer` around `Layers`.
 */
export function DesignHost({
  turnKey,
  ...props
}: DesignHostProps & {
  /** Design's open spread: what stands on the table (paper, frames, guides, picks) mounts again when it changes and
   *  the camera comes back to fit, as on a new table; the table, its bars and the panel stay and draw the next
   *  spread, so a turn mounts the spread alone. */
  turnKey?: string
}) {
  const view = useView()
  const id = props.spreadId ?? view.spreadId ?? ''
  return (
    <>
      {/* beside the table in React's tree too: a press in the panel never reaches the table's handlers */}
      <PanelHost
        spreadId={id}
        panelRest={props.panelRest}
        headerOf={props.headerOf}
      />
      <DesignHostTable {...props} id={id} turnKey={turnKey} />
    </>
  )
}

function DesignHostTable({
  id,
  turnKey,
  band,
  bar,
  over,
  pages: named,
  onPaper,
  insets,
}: DesignHostProps & { id: string; turnKey: string | undefined }) {
  const ids = useSyncExternalStore(subscribeBookStore, getSpreadIdsSnapshot)
  const trim = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book.settings.trim,
  )
  // a spread edit is a new spreads list: the book store's call is the spread's too
  const snapshot = useSyncExternalStore(subscribeBookStore, () =>
    getSpreadPaintSnapshot(id),
  )
  const tool = useBarTool()
  const views = useViews()
  const held = useHeld()
  const typing = useTyping()
  const crop = useCrop()
  const press = usePress(id)

  const index = ids.indexOf(id)
  const pages = named ?? (index < 0 ? '' : pageLabel(index, ids.length))
  const pair = spreadBox(trim)
  // a single page is its own half of the pair's place, on its side (M326): the layer, its frames and handles and
  // the paper go by the page's box; the camera stands on the pair's (`TableArea`)
  const side = sideOf(index, ids.length)
  const box =
    side === undefined ? pair : { width: pair.width / 2, height: pair.height }
  const { frames, angles } =
    snapshot === undefined
      ? { frames: [], angles: {} }
      : layerFrames(
          snapshot.resolved.items,
          snapshot.resolved.spreadWidthMm,
          snapshot.resolved.spreadHeightMm,
        )
  return (
    <DesignTable
      pages={pages}
      tool={tool}
      typing={typing?.frameId ?? null}
      {...press}
    >
      {band}
      <TableArea
        spread
        {...designTable(insets, views.has('rulers'))}
        turn={turnKey}
        over={
          <>
            {over}
            {bar ?? <DesignBar spreadId={id} />}
            <DesignStatus />
          </>
        }
      >
        <Fragment key={turnKey}>
          <div
            className="po-design-page"
            data-side={side}
            style={{
              width: box.width,
              marginLeft: side === 'right' ? box.width : 0,
            }}
          >
            <SelectLayer
              spreadId={id}
              paper={
                <Paper
                  spreadId={id}
                  width={pair.width}
                  alone={side !== undefined}
                  parts={{ Box: PaperBox, Slot }}
                  under={
                    <>
                      <Grid spreadId={id} />
                      {onPaper}
                    </>
                  }
                />
              }
              pages={pages}
              view={views}
              frames={frames}
              angles={angles}
              size={{ w: box.width, h: box.height }}
              snap={held.snap}
              masters={<MasterItems />}
              typed={typing?.frameId ?? null}
              typing={() => <Typing />}
              crop={crop === null ? null : { id: crop, box: <Crop /> }}
            />
          </div>
          <Guides spreadId={id} />
          <Select spreadId={id} />
        </Fragment>
      </TableArea>
      <Menu />
    </DesignTable>
  )
}
