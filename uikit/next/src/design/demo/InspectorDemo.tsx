import { createElement, useEffect, useState } from "react"
import type { Key } from "react-aria-components"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { SpreadBar } from "../../frame/SpreadBar/SpreadBar"
import { Table } from "../../frame/Table/Table"
import { TopBar } from "../../frame/TopBar/TopBar"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import type { KitDemo } from "../../pages/types"
import { DESIGN_INSETS, DesignSurface, DesignTable } from "../DesignSurface/DesignSurface"
import { CaptionSection } from "../Inspector/CaptionSection"
import { FrameSection } from "../Inspector/FrameSection"
import { Inspector, InspectorHeader } from "../Inspector/Inspector"
import { PhotoSection } from "../Inspector/PhotoSection"
import { scenariosOf } from "../scenarios"
import {
  type FrameKey,
  frameMm,
  LAYERS_7_8,
  layerWord,
  type OrderMove,
  pageWord,
  photoFile,
  ppiOf,
  rangeOf,
  reorder,
  withMm,
} from "./inspector"
import { ARROWS, nudge, pressFrame, type Selection, SHIFT_STEP } from "./selection"
import { type DesignFrame, type DesignSpread, spreadAt } from "./spreads"
import { type DesignStart, viewsFrom } from "./state"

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
function useInspectorDemo(start: DesignStart, spread: DesignSpread) {
  const [frames, setFrames] = useState<DesignFrame[]>(() => [...spread.frames, ...(start.extra ?? [])])
  const [selected, setSelected] = useState<Selection>(start.selected ?? [])
  const [hover, setHover] = useState<string | null>(start.hover ?? null)
  const [layers, setLayers] = useState<readonly string[]>(() =>
    spread.index === 3 ? [...LAYERS_7_8, ...(start.extra ?? []).map((f) => f.id)] : frames.map((f) => f.id),
  )
  const [locked, setLocked] = useState<ReadonlySet<string>>(() => new Set())
  const [angles, setAngles] = useState<Readonly<Record<string, number>>>({})
  const [styles, setStyles] = useState<Readonly<Record<string, Key>>>({})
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
    setStyle: (id: string, k: Key) => {
      setStyles((s) => ({ ...s, [id]: k }))
    },
    setCaption: (id: string, v: string) => {
      setCaptions((c) => ({ ...c, [id]: v }))
    },
  }
}

/** The panel for the selection: a photo frame alone shows Photo, Frame and Caption. Spread, Empty frame, Text and
 *  several frames are D10, D12, D13, D17; until then the slot stays empty for them. */
function PanelFor({ spread, s }: { spread: DesignSpread; s: ReturnType<typeof useInspectorDemo> }) {
  const [id] = s.selected
  const frame = s.selected.length === 1 ? s.frames.find((f) => f.id === id) : undefined
  if (!frame || frame.kind !== "photo" || !frame.photo) return null
  const mm = frameMm(frame)
  const file = photoFile(frame.photo)
  const ranges = Object.fromEntries(KEYS.map((k) => [k, rangeOf(frame, k)])) as Record<
    FrameKey,
    { min: number; max: number }
  >
  const at = s.layers.indexOf(frame.id)
  return (
    <Inspector header={<InspectorHeader icon="image" title="Photo" sub={pageWord(spread.pages, frame)} />}>
      <PhotoSection key={frame.id} photo={frame.photo} file={file} ppi={ppiOf(file, mm.w)} />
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
        style={s.styles[frame.id] ?? "none"}
        onStyle={(k) => {
          s.setStyle(frame.id, k)
        }}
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
      <CaptionSection
        value={s.captions[frame.id] ?? ""}
        onChange={(v) => {
          s.setCaption(frame.id, v)
        }}
      />
    </Inspector>
  )
}

/** Design with the inspector, from a scenario's start (as `DesignDemo`, plus the panel). */
export function InspectorDemo({ start }: { start: DesignStart }) {
  const [views, setViews] = useState<Set<Key>>(() => new Set(start.views))
  const spread = spreadAt(start.spread)
  const s = useInspectorDemo(start, spread)
  const book = SAMPLE_BOOK
  return (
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
              frames={s.frames}
              selected={s.selected}
              hover={s.hover}
              onHover={s.setHover}
            />
          </Table>
        </DesignTable>
      }
      inspector={<PanelFor spread={spread} s={s} />}
    />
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
