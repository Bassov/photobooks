import { type CSSProperties, Fragment, useEffect, useState } from "react"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { EditorFrame } from "../EditorFrame/EditorFrame"
import { pagerLabel, SAMPLE_BOOK, SAMPLE_LEFT_OUT, SAMPLE_MISSING, SAMPLE_PHOTOS } from "../demo/sampleBook"
import { back, withMode, type FrameStart } from "../demo/state"
import { SpreadBar } from "../SpreadBar/SpreadBar"
import { viewTable } from "../demo/viewTable"
import { TopBar } from "../TopBar/TopBar"
import { TrayLine } from "../TrayLine/TrayLine"
import { Tray, type TrayStart } from "./Tray"
import { type LeftOutFile, runToast, type TrayRun } from "./trayModel"

/** A scenario of the page `editor-shell-filmstrip` (spec 5): the frame's start, the tray's, and the book. */
export interface TrayScenarioStart {
  frame: FrameStart
  tray?: TrayStart
  /** Every photograph in a frame (`91 of 91 placed`). */
  allPlaced?: boolean
  /** The cover is on the table: the tray has no `Fill empty frames`. */
  cover?: boolean
  /** The folder being read or checked: `done` of the 91 so far, the rest in `ms`; `leftOut`: it ends with the
   *  sample's three files left out. */
  run?: { kind: TrayRun["kind"]; done: number; ms: number; leftOut?: boolean }
  /** The sample's three files left out, their list closed or open. */
  leftOut?: "closed" | "open"
  /** The sample's two photographs gone from the folder. */
  missing?: boolean
}

/** In the kit `Check for new photos` runs for 2 s and finds nothing new (spec 4.2). */
const CHECK_MS = 2000
/** The toasts stand above the tray: its height + 26 px on the whole book, + 76 on a spread (spec 4.1). */
export const ABOVE_TRAY = { book: 26, spread: 76 } as const

/** The whole frame, live, with the tray in its slot: full in Arrange, one line in Design (`Show photos` goes back
 *  to Arrange). The folder's run, the list of files left out and the toasts live here, so both trays show them.
 *  The frame's own parts as `FrameDemo` draws them. */
export function TrayFrameDemo({ start }: { start: TrayScenarioStart }) {
  const [s, setS] = useState(start.frame)
  const book = SAMPLE_BOOK
  // B11: the cover stands on the table (as `cover-editor` / `Cover` sets it) until Back goes to the whole book
  const onCover = start.cover === true && s.view === "spread"
  const photos = SAMPLE_PHOTOS.map((p) => ({
    ...p,
    placed: start.allPlaced ? true : p.placed,
    missing: start.missing === true && SAMPLE_MISSING.includes(p.id),
  }))
  const all = photos.length
  // the run as it started (it does not change while it runs) and how far it is
  const [plan, setPlan] = useState<TrayRun | null>(() =>
    start.run
      ? { ...start.run, all, step: start.run.ms / Math.max(1, all - start.run.done), leftOut: start.run.leftOut }
      : null,
  )
  const [done, setDone] = useState(start.run?.done ?? 0)
  const run = plan ? { ...plan, done } : null
  const [leftOut, setLeftOut] = useState<readonly LeftOutFile[]>(start.leftOut ? SAMPLE_LEFT_OUT : [])
  const [leftOutOpen, setLeftOutOpen] = useState(start.leftOut === "open")
  const [queue] = useState(() => new ToastQueue())
  usePhotoTrouble(queue)
  const trayH = useTrayHeight(s.mode)

  // one more photo every `step` ms, all set when the run starts; at the end the row leaves and one toast says
  // what came of it
  useEffect(() => {
    if (!plan) return
    const end = () => {
      setPlan(null)
      const files = plan.leftOut ? SAMPLE_LEFT_OUT : []
      if (plan.leftOut) setLeftOut(files)
      const words = runToast(plan, book.folder, 0, files.length)
      queue.add(
        words.more
          ? {
              ...words,
              mark: "triangle",
              action: {
                label: "Show",
                onAction: () => {
                  setLeftOutOpen(true)
                },
              },
            }
          : words,
      )
    }
    const timers = Array.from({ length: plan.all - plan.done }, (_, i) =>
      window.setTimeout(
        () => {
          if (plan.done + i + 1 < plan.all) setDone(plan.done + i + 1)
          else end()
        },
        plan.step * (i + 1),
      ),
    )
    return () => {
      timers.forEach((t) => {
        window.clearTimeout(t)
      })
    }
  }, [plan, queue, book.folder])

  const onCheck = () => {
    setDone(0)
    setPlan({ kind: "check", done: 0, all, step: CHECK_MS / all })
  }
  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY[s.view])}px` } as CSSProperties
  return (
    <>
      <EditorFrame
        mode={s.mode}
        view={s.view}
        bar={
          <TopBar
            view={s.view}
            mode={s.mode}
            title={book.title}
            size={book.size}
            pages={book.pages}
            onBack={() => setS(back)}
            onMode={(m) => setS((x) => withMode(x, m))}
          />
        }
        table={
          <Fragment key={`${s.view} ${s.mode}`}>
            {viewTable(onCover ? "cover" : s.view, s.mode, {
              onOpen: () => setS({ mode: "arrange", view: "spread" }),
              bars:
                s.view === "spread" && !onCover ? <SpreadBar mode={s.mode} pager={pagerLabel(book.spread, book.pages)} /> : null,
            })}
          </Fragment>
        }
        tray={
          s.mode === "design" ? (
            <TrayLine photos={photos} run={run} onShow={() => setS((x) => withMode(x, "arrange"))} />
          ) : (
            <Tray
              photos={photos}
              folder={book.folder}
              cover={start.cover}
              run={run}
              leftOut={leftOut}
              leftOutOpen={leftOutOpen}
              onLeftOutOpen={setLeftOutOpen}
              onLeftOut={setLeftOut}
              onCheck={onCheck}
              {...start.tray}
            />
          )
        }
      />
      <ToastRegion queue={queue} style={region} />
    </>
  )
}

/** The tray's height as it stands (98 full, 40 as one line; the handle changes it). */
export function useTrayHeight(mode: FrameStart["mode"]) {
  const [h, setH] = useState(mode === "design" ? 40 : 98)
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".pk-frame-tray")
    if (!el) return
    const ro = new ResizeObserver(() => {
      setH(el.getBoundingClientRect().height)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [mode])
  return h
}
