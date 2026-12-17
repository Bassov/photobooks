import { useSyncExternalStore } from 'react'
import { ToggleButtonGroupContext } from 'react-aria-components'
import {
  getSpreadIdsSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { setEditorTool } from '../../../editor/editorToolStore'
import { SpreadBar, ZoomItem } from '../../kitFrame'
import { pagerWords } from '../spread/arrange'
import { useDesignPager } from './cover/coverInDesign'
import { isBarTool, setViews, useBarTool, useViews } from './designView'

/**
 * Design's bar under the spread (Spec rd-prod-w3 §6 P22a, the kit's `#/demo` Design): P12's pager words over the
 * book's spreads, its arrows on the one walk past them to the endpapers and the Cover (P29 `useDesignPager`);
 * Select, Frame, Text over `editorToolStore` (V, F, T; the group set through react-aria's
 * `ToggleButtonGroupContext` as the kit's demo sets it); Grid, Guides, Snap, Rulers over today's view flags and
 * their chords; the kit's zoom item over the table's camera.
 */
export function DesignBar({ spreadId }: { spreadId: string }) {
  const ids = useSyncExternalStore(subscribeBookStore, getSpreadIdsSnapshot)
  const index = ids.indexOf(spreadId)
  const tool = useBarTool()
  const views = useViews()
  const pager = useDesignPager(spreadId)

  if (index < 0) return null
  return (
    <ToggleButtonGroupContext.Provider
      value={{
        selectedKeys: [tool],
        // the view switches' group hears it too: only a tool's key picks a tool
        onSelectionChange: (keys) => {
          const [key] = keys
          if (isBarTool(key)) setEditorTool(key)
        },
      }}
    >
      <SpreadBar
        mode="design"
        pager={pagerWords(index, ids.length)}
        {...pager}
        zoom={<ZoomItem />}
        views={views}
        onViews={setViews}
      />
    </ToggleButtonGroupContext.Provider>
  )
}
