import { createElement, useEffect, useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import type { Key } from "react-aria-components"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { DesignWindow, useInspectorKey } from "./DesignWindow"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import type { KitDemo } from "../../pages/types"
import { DESIGN_INSETS, DesignSurface, DesignTable } from "../DesignSurface/DesignSurface"
import { BackgroundSection } from "../Inspector/BackgroundSection"
import { CaptionSection } from "../Inspector/CaptionSection"
import { FrameSection } from "../Inspector/FrameSection"
import { GridSection } from "../Inspector/GridSection"
import { Inspector, InspectorHeader } from "../Inspector/Inspector"
import { MasterSection } from "../Inspector/MasterSection"
import { PhotoSection } from "../Inspector/PhotoSection"
import { AlignSection, DistributeSection, OrderSection } from "../Inspector/SeveralSections"
import { SaveStyleDialog } from "../SaveStyleDialog/SaveStyleDialog"
import { scenariosOf } from "../scenarios"
import { StyledFrame } from "../StyledFrame/StyledFrame"
import {
  type FrameKey,
  frameMm,
  LAYERS_7_8,
  layerWord,
  layersWord,
  lockedWord,
  aligned,
  type AlignMove,
  atEnd,
  distributed,
  reorderMany,
  type OrderMove,
  pageWord,
  photoFile,
  type PhotoStart,
  photoState,
  ppiOf,
  rangeOf,
  reorder,
  SMALL_FILE,
  withMm,
} from "./inspector"
import { ARROWS, nudge, pressFrame, type Selection, severalWords, SHIFT_STEP } from "./selection"
import {
  BACKGROUNDS,
  differs,
  type GridKey,
  gridShown,
  gridValue,
  type InspectorStart,
  MASTERS,
  panelStart,
  type SpreadPanelState,
  spreadSub,
  withGrid,
  withMaster,
  withSame,
  withSource,
} from "./spreadPanel"
import { type DesignFrame, type DesignSpread, spreadAt } from "./spreads"
import { type DesignStart, viewsFrom } from "./state"
import {
  chosenStyle,
  type FrameStyle,
  nameInUse,
  NONE,
  type OwnStyle,
  proposedName,
  SAMPLE_OWN,
  saveStyle,
  type StylesStart,
  withLook,
} from "./styles"

/** A scenario's start for the inspector: the Spread panel's (D12), the frame styles' (D11) and the selected frame's
 *  photo (D10). */
type InspectorDemoStart = InspectorStart & { styles?: StylesStart; photo?: PhotoStart }

/** The spread's frames at the start: the selected frame's file gone from the folder when the scenario says so. */
function framesAtStart(start: InspectorDemoStart, spread: DesignSpread): DesignFrame[] {
  const frames = [...spread.frames, ...(start.extra ?? [])]
  const id = start.selected?.[0]
  if (start.photo?.missing !== true || id === undefined) return frames
  return frames.map((f) => (f.id === id && f.photo ? { ...f, photo: { ...f.photo, missing: true } } : f))
}

/** Whether a frame is drawn with its style (a photo frame with any style but None). */
const styled = (f: DesignFrame, style: FrameStyle | undefined): style is FrameStyle =>
  f.kind === "photo" && style !== undefined && style.key !== "none"

/* Design with its inspector (Designer spec rd-design 4.7, scenario IN01): D3's Design demo composed again with the
   inspector in rd-frame's slot, because the panel writes the frame back (X, Y, W, H) and D3's selection hook keeps
   its frames to itself. Selection and arrows as D3's (`selection.ts`); a locked frame does not move. Kit only. */

const KEYS: readonly FrameKey[] = ["x", "y", "w", "h"]

/** Whether a key belongs to the spread (as `useSelection`): focus on the page or on the Design table. */
const onSpread = (target: EventTarget | null) =>
  target === document.body ||
  target === document.documentElement ||
  (target instanceof HTMLElement && target.classList.contains("pk-design-table"))

/** The demo's state: the frames as the panel and the arrows leave them, the selection, the stack, what is locked,
 *  the angles, styles and captions the panel holds. */
function useInspectorDemo(start: InspectorDemoStart, spread: DesignSpread) {
  const [frames, setFrames] = useState<DesignFrame[]>(() => framesAtStart(start, spread))
  const [selected, setSelected] = useState<Selection>(start.selected ?? [])
  const [hover, setHover] = useState<string | null>(start.hover ?? null)
  const [layers, setLayers] = useState<readonly string[]>(() =>
    spread.index === 3 ? [...LAYERS_7_8, ...(start.extra ?? []).map((f) => f.id)] : frames.map((f) => f.id),
  )
  const [locked, setLocked] = useState<ReadonlySet<string>>(() => new Set(start.locked))
  const [angles, setAngles] = useState<Readonly<Record<string, number>>>(() => ({ ...start.angles }))
  const [styles, setStyles] = useState<Readonly<Record<string, FrameStyle>>>(() => ({ ...start.styles?.frames }))
  const [own, setOwn] = useState<readonly OwnStyle[]>(SAMPLE_OWN)
  /** The frame `Save as a style…` was opened for, and the name it proposed. */
  const [saving, setSaving] = useState<{ id: string; name: string } | null>(() => {
    const id = start.selected?.[0]
    return start.styles?.open === "dialog" && id !== undefined
      ? { id, name: proposedName(start.styles.frames?.[id]?.key ?? "none", SAMPLE_OWN) }
      : null
  })
  const [captions, setCaptions] = useState<Readonly<Record<string, string>>>({})

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !onSpread(e.target)) return
      if (e.key === "Escape") {
        setSelected((sel) => (sel.length > 0 ? [] : sel))
        return
      }
      const dir = ARROWS[e.key]
      const moving = selected.filter((id) => !locked.has(id))
      if (!dir || moving.length === 0) return
      e.preventDefault()
      const step = e.shiftKey ? SHIFT_STEP : 1
      setFrames((fs) => nudge(fs, moving, dir[0] * step, dir[1] * step))
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [selected, locked])

  return {
    frames,
    selected,
    hover,
    layers,
    locked,
    angles,
    styles,
    own,
    saving,
    captions,
    setHover,
    press: (id: string | null, shift: boolean) => {
      setSelected((sel) => pressFrame(sel, id, shift))
    },
    setMm: (id: string, k: FrameKey, v: number) => {
      setFrames((fs) => fs.map((f) => (f.id === id ? withMm(f, k, v) : f)))
    },
    order: (id: string, move: OrderMove) => {
      setLayers((ls) => reorder(ls, id, move))
    },
    /** Several frames (D13): the order commands move the selection as one; Lock locks or unlocks them all. */
    orderMany: (ids: readonly string[], move: OrderMove) => {
      setLayers((ls) => reorderMany(ls, ids, move))
    },
    lockAll: (ids: readonly string[], on: boolean) => {
      setLocked((s) => {
        const next = new Set(s)
        for (const id of ids) {
          if (on) next.add(id)
          else next.delete(id)
        }
        return next
      })
    },
    /** Align and Distribute move the frames that are not locked. */
    align: (ids: readonly string[], move: AlignMove) => {
      setFrames((fs) => aligned(fs, ids, locked, move))
    },
    distribute: (ids: readonly string[], across: boolean) => {
      setFrames((fs) => distributed(fs, ids, locked, across))
    },
    lock: (id: string, on: boolean) => {
      setLocked((s) => {
        const next = new Set(s)
        if (on) next.add(id)
        else next.delete(id)
        return next
      })
    },
    setAngle: (id: string, v: number) => {
      setAngles((a) => ({ ...a, [id]: v }))
    },
    setStyle: (id: string, k: string) => {
      setStyles((s) => ({ ...s, [id]: chosenStyle(k, own) }))
    },
    setLook: (id: string, k: keyof FrameStyle["look"], v: number) => {
      setStyles((s) => ({ ...s, [id]: withLook(s[id] ?? NONE, k, v) }))
    },
    openSave: (id: string) => {
      setSaving({ id, name: proposedName(styles[id]?.key ?? "none", own) })
    },
    closeSave: () => {
      setSaving(null)
    },
    save: (name: string) => {
      if (!saving) return
      const next = saveStyle(own, name, (styles[saving.id] ?? NONE).look)
      setOwn(next.own)
      setStyles((s) => ({ ...s, [saving.id]: next.style }))
      setSaving(null)
    },
    setCaption: (id: string, v: string) => {
      setCaptions((c) => ({ ...c, [id]: v }))
    },
    /** `Remove from frame`: the frame stays, empty (the photo goes back to the tray). */
    removePhoto: (id: string) => {
      setFrames((fs) => fs.map((f) => (f.id === id ? { ...f, kind: "empty" as const, photo: undefined } : f)))
    },
  }
}

const GRID_KEYS: readonly GridKey[] = ["cols", "rows", "gutter", "rowGap", "top", "bottom", "inside", "outside"]

/** Nothing selected: the Spread panel, Master, Grid and Background (D12). */
function SpreadPanel({
  spread,
  panel,
  setPanel,
}: {
  spread: DesignSpread
  panel: SpreadPanelState
  setPanel: (f: (p: SpreadPanelState) => SpreadPanelState) => void
}) {
  const shown = gridShown(panel)
  const values = Object.fromEntries(GRID_KEYS.map((k) => [k, gridValue(shown, k)])) as Record<GridKey, number>
  return (
    <Inspector header={<InspectorHeader icon="spread" title="Spread" sub={spreadSub(spread)} />}>
      <MasterSection
        masters={MASTERS}
        master={panel.master}
        onMaster={(m) => {
          setPanel((p) => withMaster(p, m))
        }}
        changes={panel.changes}
        onReset={(id) => {
          setPanel((p) => ({ ...p, changes: p.changes.filter((c) => c.id !== id) }))
        }}
        onResetAll={() => {
          setPanel((p) => ({ ...p, changes: [] }))
        }}
      />
      <GridSection
        master={panel.master}
        source={panel.source}
        onSource={(src) => {
          setPanel((p) => withSource(p, src))
        }}
        values={values}
        onValue={(k, v) => {
          setPanel((p) => withGrid(p, k, v))
        }}
        differs={(k) => differs(panel, k)}
        same={panel.same}
        onSame={(on) => {
          setPanel((p) => withSame(p, on))
        }}
      />
      <BackgroundSection
        swatches={BACKGROUNDS}
        value={panel.background}
        onChange={(i) => {
          setPanel((p) => ({ ...p, background: i }))
        }}
      />
    </Inspector>
  )
}

/** The panel for the selection: nothing selected shows the Spread panel; a photo frame alone shows Photo, Frame and
 *  Caption; an empty frame `Empty frame` with Photo (empty) and Frame (D10); several frames Align, Distribute and
 *  Order (D13). A text frame is D17's; until then the slot stays empty for it. */
function PanelFor({
  spread,
  s,
  panel,
  setPanel,
  listOpen,
  photoStart,
  startId,
}: {
  spread: DesignSpread
  s: ReturnType<typeof useInspectorDemo>
  panel: SpreadPanelState
  setPanel: (f: (p: SpreadPanelState) => SpreadPanelState) => void
  /** The Style list stands open at the start (IN07). */
  listOpen: boolean
  /** The scenario's photo of the frame it selected (IN04–IN06). */
  photoStart: PhotoStart | undefined
  startId: string | undefined
}) {
  if (s.selected.length === 0) return <SpreadPanel spread={spread} panel={panel} setPanel={setPanel} />
  const [id] = s.selected
  const frame = s.selected.length === 1 ? s.frames.find((f) => f.id === id) : undefined
  if (s.selected.length > 1) return <SeveralPanel s={s} />
  if (!frame || frame.kind === "text") return null
  const mm = frameMm(frame)
  // locked (hand-off 4.1, `05d`): the header's second line says so
  const sub = `${pageWord(spread.pages, frame)}${s.locked.has(frame.id) ? ", locked" : ""}`
  const photo = frame.kind === "photo" ? frame.photo : undefined
  const named = photo ? photoFile(photo) : undefined
  // the scenario's small file stands in the frame it selected (IN04, IN06: `38`'s 760 × 507)
  const file = named && photoStart?.small === true && frame.id === startId ? { ...named, ...SMALL_FILE } : named
  const ppi = file ? ppiOf(file, mm.w) : 0
  const ranges = Object.fromEntries(KEYS.map((k) => [k, rangeOf(frame, k)])) as Record<
    FrameKey,
    { min: number; max: number }
  >
  const at = s.layers.indexOf(frame.id)
  const header = photo ? (
    <InspectorHeader icon="image" title="Photo" sub={sub} />
  ) : (
    <InspectorHeader icon="frame" title="Empty frame" sub={sub} />
  )
  const adjust = frame.id === startId ? photoStart?.adjust : undefined
  return (
    <Inspector header={header}>
      <PhotoSection
        key={frame.id}
        state={photoState(photo, ppi)}
        photo={photo}
        file={file}
        ppi={ppi}
        folder={SAMPLE_BOOK.folder}
        defaultAdjustOpen={adjust !== undefined}
        defaultAdjust={adjust}
        onRemove={() => {
          s.removePhoto(frame.id)
        }}
      />
      <FrameSection
        mm={mm}
        ranges={ranges}
        onMm={(k, v) => {
          s.setMm(frame.id, k, v)
        }}
        angle={s.angles[frame.id] ?? 0}
        onAngle={(v) => {
          s.setAngle(frame.id, v)
        }}
        style={s.styles[frame.id]?.key ?? "none"}
        onStyle={(k) => {
          s.setStyle(frame.id, k)
        }}
        own={s.own}
        look={(s.styles[frame.id] ?? NONE).look}
        onLook={(k, v) => {
          s.setLook(frame.id, k, v)
        }}
        onSaveAs={() => {
          s.openSave(frame.id)
        }}
        listOpen={listOpen}
        layer={layerWord(s.layers, frame.id)}
        atBack={at === 0}
        atFront={at === s.layers.length - 1}
        onOrder={(move) => {
          s.order(frame.id, move)
        }}
        locked={s.locked.has(frame.id)}
        onLocked={(on) => {
          s.lock(frame.id, on)
        }}
      />
      {/* an empty frame has no Caption section (hand-off 4.7) */}
      {photo ? (
        <CaptionSection
          value={s.captions[frame.id] ?? ""}
          onChange={(v) => {
            s.setCaption(frame.id, v)
          }}
        />
      ) : null}
    </Inspector>
  )
}

/** Several frames (D13; hand-off 4.3, `08`, `08c`): the header counts them (`3 frames`, `2 photos, 1 empty`);
 *  Align, Distribute, Order with `layers 3–5 of 6` and Lock, `1 of 3 locked` beside the switch when some are. */
function SeveralPanel({ s }: { s: ReturnType<typeof useInspectorDemo> }) {
  const ids = s.selected
  const { title, sub } = severalWords(s.frames.filter((f) => ids.includes(f.id)))
  const free = ids.filter((id) => !s.locked.has(id)).length
  const allLocked = free === 0
  return (
    <Inspector header={<InspectorHeader icon="multi" title={title} sub={sub} />}>
      <AlignSection
        isDisabled={free === 0}
        onAlign={(move) => {
          s.align(ids, move)
        }}
      />
      <DistributeSection
        isDisabled={ids.length < 3 || free === 0}
        onDistribute={(across) => {
          s.distribute(ids, across)
        }}
      />
      <OrderSection
        layers={layersWord(s.layers, ids)}
        atBack={atEnd(s.layers, ids, false)}
        atFront={atEnd(s.layers, ids, true)}
        onOrder={(move) => {
          s.orderMany(ids, move)
        }}
        allLocked={allLocked}
        count={lockedWord(ids, s.locked)}
        onLocked={(on) => {
          s.lockAll(ids, on)
        }}
      />
    </Inspector>
  )
}

/** The styled frames on the paper (D11). The surface draws each frame as rd-book's `Slot` and is not this item's to
 *  edit: a styled frame goes to it as an empty text frame (its box, line and handles stay, nothing is painted) and
 *  its `StyledFrame` is put into the paper here, under the selection's layer. */
function StyledFrames({ frames, styles }: { frames: readonly DesignFrame[]; styles: Record<string, FrameStyle> }) {
  const [paper, setPaper] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    setPaper(document.querySelector<HTMLElement>(".pk-design-paper"))
  }, [])
  if (!paper) return null
  return createPortal(
    frames.map((f) => {
      const style = styles[f.id]
      return styled(f, style) ? (
        <StyledFrame key={f.id} id={f.id} frame={f} photo={f.photo ?? null} look={style.look} styleKey={style.key} />
      ) : null
    }),
    paper,
  )
}

/** Design with the inspector, from a scenario's start (as `DesignDemo`, plus the panel). The Spread panel's grid and
 *  master are what the surface draws: a typed number moves the grid under the spread, `None` takes the master's
 *  items away. A frame's style shows on the page (D11). */
export function InspectorDemo({ start }: { start: InspectorDemoStart }) {
  const [views, setViews] = useState<Set<Key>>(() => new Set(start.views))
  const base = spreadAt(start.spread)
  const [panel, setPanel] = useState<SpreadPanelState>(() => panelStart(base, start.panel))
  const spread: DesignSpread = {
    ...base,
    master: panel.master === null ? null : "A",
    items: panel.master === null ? [] : base.items,
    grid: gridShown(panel),
  }
  const s = useInspectorDemo(start, base)
  const onSurface = s.frames.map((f) => (styled(f, s.styles[f.id]) ? { ...f, kind: "text" as const, lines: [] } : f))
  const book = SAMPLE_BOOK
  const inspector = useInspectorKey(start.inspectorHidden === true)
  return (
    <DesignWindow inspector={inspector} window={start.window}>
    <EditorFrame
      mode="design"
      view="spread"
      bar={<TopBar view="spread" mode="design" title={book.title} size={book.size} pages={book.pages} />}
      table={
        <DesignTable pages={spread.pages} onPress={s.press}>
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
              view={viewsFrom(views)}
              frames={onSurface}
              selected={s.selected}
              hover={s.hover}
              locked={s.locked}
              onHover={s.setHover}
            />
            <StyledFrames frames={s.frames} styles={s.styles} />
          </Table>
        </DesignTable>
      }
      inspector={
        <>
          <PanelFor
            spread={spread}
            s={s}
            panel={panel}
            setPanel={setPanel}
            listOpen={start.styles?.open === "list"}
            photoStart={start.photo}
            startId={start.selected?.[0]}
          />
          <SaveStyleDialog
            key={s.saving?.id ?? "closed"}
            isOpen={s.saving !== null}
            initialName={s.saving?.name ?? ""}
            inUse={(name) => nameInUse(name, s.own)}
            onSave={s.save}
            onCancel={s.closeSave}
          />
        </>
      }
    />
    </DesignWindow>
  )
}

/** The feature's demo (as `designDemo`): Design with its inspector from the scenario's start. */
export function inspectorDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function InspectorScenarioDemo({ scenario }: { scenario: string }) {
    const sc = list.find((x) => x.name === scenario) ?? list.at(0)
    return sc ? createElement(InspectorDemo, { key: sc.name, start: sc.start }) : null
  }
}
