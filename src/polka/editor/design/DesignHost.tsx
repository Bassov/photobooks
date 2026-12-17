import { useSyncExternalStore, type ReactNode } from 'react'
import { pageLabel } from '../../../core'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  getSpreadPaintSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { PaperBox, Slot } from '../../kitBook'
import { DesignTable } from '../../kitDesign'
import { spreadBox } from '../frame/place'
import { TableArea } from '../frame/TableArea'
import { Paper } from '../paper/Paper'
import { useView } from '../state/view'
import { DesignBar } from './DesignBar'
import { PanelHost, type PanelHostProps } from './PanelHost'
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
}

/**
 * Design's table (Spec rd-prod-w3 §4, §6 P22a): the kit's `DesignTable` around P09b's table and camera; under the
 * camera the kit's `Layers` over the product's `Paper` at the spread's 100 % box; Design's bar under the spread.
 * The wave's slots stand in until their items replace them. The picked frames, the press and their lines are
 * Select's (P23a): `usePress` on the table, `SelectLayer` around `Layers`.
 */
export function DesignHost({
  spreadId,
  band,
  bar,
  over,
  panelRest,
  headerOf,
}: DesignHostProps) {
  const view = useView()
  const id = spreadId ?? view.spreadId ?? ''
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
  const pages = index < 0 ? '' : pageLabel(index, ids.length)
  const box = spreadBox(trim)
  const { frames, angles } =
    snapshot === undefined
      ? { frames: [], angles: {} }
      : layerFrames(
          snapshot.resolved.items,
          snapshot.resolved.spreadWidthMm,
          snapshot.resolved.spreadHeightMm,
        )
  return (
    <>
      {/* beside the table in React's tree too: a press in the panel never reaches the table's handlers */}
      <PanelHost spreadId={id} panelRest={panelRest} headerOf={headerOf} />
      <DesignTable
        pages={pages}
        tool={tool}
        typing={typing?.frameId ?? null}
        {...press}
      >
        {band}
        <TableArea
          over={
            <>
              {over}
              {bar ?? <DesignBar spreadId={id} />}
            </>
          }
        >
          <SelectLayer
            spreadId={id}
            paper={
              <Paper
                spreadId={id}
                width={box.width}
                parts={{ Box: PaperBox, Slot }}
                under={<Grid />}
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
          <Guides />
          <Select spreadId={id} />
        </TableArea>
        <Menu />
      </DesignTable>
    </>
  )
}
