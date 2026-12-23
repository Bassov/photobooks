import { useMemo, useSyncExternalStore } from 'react'
import type { ResolvedItem } from '../../../core'
import { EDITOR_SHORTCUT, registerKeymap } from '../../../editor/editorKeymap'
import { installEditorGridKeys } from '../../../editor/installEditorGridKeys'
import {
  getEditorTool,
  setEditorTool,
  subscribeEditorTool,
  type EditorTool,
} from '../../../editor/editorToolStore'
import {
  getGridVisible,
  getSnapOn,
  setGridVisible,
  setSnapOn,
  subscribeGridVisible,
  subscribeSnapOn,
} from '../../../editor/gridView'
import {
  getGuidesVisible,
  setGuidesVisible,
  subscribeGuidesVisible,
} from '../../../editor/guidesView'
import {
  getRulersVisible,
  setRulersVisible,
  subscribeRulersVisible,
} from '../../../editor/rulersView'
import type { LayersProps } from '../../kitDesign'

/** The spread's own frames as `Layers` takes them: boxes in fractions of the spread, ids and angles. A master's
 *  items are the engine's and take no line (w3 §2). */
export function layerFrames(
  items: readonly ResolvedItem[],
  widthMm: number,
  heightMm: number,
): {
  frames: LayersProps['frames']
  angles: NonNullable<LayersProps['angles']>
} {
  const own = items.filter((item) => item.parent !== true)
  const angles: Record<string, number> = {}
  for (const item of own) {
    if (item.rotation !== 0) angles[item.frameId] = item.rotation
  }
  return {
    frames: own.map((item) => ({
      id: item.frameId,
      x: item.rectMm.x / widthMm,
      y: item.rectMm.y / heightMm,
      w: item.rectMm.width / widthMm,
      h: item.rectMm.height / heightMm,
    })),
    angles,
  }
}

/** The bar's tools (the kit's `DesignTool`): `hand` is never one (pan is Space or `H` held, D10.6). */
export type BarTool = Exclude<EditorTool, 'hand'>
/** The bar's view switches (the kit's `DesignView`). */
type DesignView = LayersProps['view'] extends ReadonlySet<infer V> ? V : never

export function isBarTool(key: unknown): key is BarTool {
  return key === 'select' || key === 'frame' || key === 'text'
}

/** The tool the bar shows: the store's, `select` for a `hand` set elsewhere. */
export function barTool(tool: EditorTool): BarTool {
  return tool === 'hand' ? 'select' : tool
}

/** A select's trigger or its open list: letters there are its own type-ahead (the kit's `Select` is a button, which
 *  the editor's typing check does not count), so they pick no tool (old `principles-select-keys`). */
function inSelect(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('[aria-haspopup="listbox"], [role="listbox"]') !== null
  )
}

/**
 * Design's keys while it is on: V, F, T pick the bar's tool alone (no modifier; `H` is the camera's hand, never a
 * tool, D10.6) and today's chords flip Grid, Guides, Snap, Rulers (`installEditorGridKeys`); none while a field
 * takes the keys or a layer holds them. Returns the uninstaller.
 */
export function installDesignKeys(): () => void {
  const tools: readonly (readonly [string, BarTool])[] = [
    ['v', 'select'],
    ['f', 'frame'],
    ['t', 'text'],
  ]
  const offTools = registerKeymap(
    tools.map(([key, tool]) => ({
      id: `design-tool-${tool}`,
      chords: [{ key }],
      off: EDITOR_SHORTCUT,
      run: (event) => {
        if (inSelect(event.target)) return false
        setEditorTool(tool)
        return true
      },
    })),
  )
  const offGrid = installEditorGridKeys()
  return () => {
    offTools()
    offGrid()
  }
}

/** The bar's tool: the store's (a `hand` set elsewhere reads `select`). */
export function useBarTool(): BarTool {
  return useSyncExternalStore(subscribeEditorTool, () =>
    barTool(getEditorTool()),
  )
}

const VIEWS: readonly {
  key: DesignView
  get: () => boolean
  set: (on: boolean) => void
  subscribe: (fn: () => void) => () => void
}[] = [
  {
    key: 'grid',
    get: getGridVisible,
    set: setGridVisible,
    subscribe: subscribeGridVisible,
  },
  {
    key: 'guides',
    get: getGuidesVisible,
    set: setGuidesVisible,
    subscribe: subscribeGuidesVisible,
  },
  { key: 'snap', get: getSnapOn, set: setSnapOn, subscribe: subscribeSnapOn },
  {
    key: 'rulers',
    get: getRulersVisible,
    set: setRulersVisible,
    subscribe: subscribeRulersVisible,
  },
]

/** The switches on when Design first shows in a session (the kit's `DEFAULT_VIEWS`, w3 §6 P22a). */
const FIRST_VIEWS: ReadonlySet<DesignView> = new Set(['grid', 'guides', 'snap'])

let seeded = false

/** Design's first show in a session: Grid, Guides, Snap on, Rulers off; later shows keep what was set. */
export function seedViews(): void {
  if (seeded) return
  seeded = true
  setViews(FIRST_VIEWS)
}

/** The bar's switches set: each flag on when its key is in `on`. */
export function setViews(on: ReadonlySet<unknown>): void {
  for (const view of VIEWS) view.set(on.has(view.key))
}

/** The switches on, in the bar's order, as one key (a stable snapshot). */
export function viewsKey(): string {
  return VIEWS.filter((v) => v.get())
    .map((v) => v.key)
    .join(' ')
}

/** @public outside React: hears each of the four flags. */
export const subscribeViews = (fn: () => void): (() => void) => {
  const offs = VIEWS.map((v) => v.subscribe(fn))
  return () => {
    for (const off of offs) off()
  }
}

/** The bar's switches that are on. */
export function useViews(): ReadonlySet<DesignView> {
  const key = useSyncExternalStore(subscribeViews, viewsKey, viewsKey)
  return useMemo(() => {
    const on = key.split(' ')
    return new Set(VIEWS.filter((v) => on.includes(v.key)).map((v) => v.key))
  }, [key])
}
