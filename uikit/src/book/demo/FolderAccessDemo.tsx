import { useEffect, useState } from "react"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { back, type FrameStart, withMode } from "../../frame/demo/state"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"
import type { TrayRun } from "../../frame/Tray/trayModel"
import { viewTable } from "../../frame/demo/viewTable"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { Flatplan } from "../Flatplan/Flatplan"
import { finishTip, type FolderWithheld, TrayNotice, TrayNoticeButton } from "../TrayNotice/TrayNotice"
import type { BookStart } from "./BookDemo"
import { BOOK } from "./book"

/* rd-book B16: the book's photo folder withheld (hand-off 4.10, spec 4.10). The book opens from its saved previews;
   the tray says so in the strip's place and holds the one yellow button; Finish is off with its tooltip. */

/** Where a scenario starts: why the folder is withheld, or already allowed (the check under way). */
export interface FolderStart {
  why: FolderWithheld
  allowed?: boolean
}

/** In the kit `Allow` (and `Try again`) answers yes after 600 ms (spec 4.10). */
export const ALLOW_MS = 600
/** The check that follows, as the frame's `Check for new photos` (rd-frame spec 4.2): 2 s. */
export const CHECK_MS = 2000

const ALL = SAMPLE_PHOTOS.length
const checkRun = (): TrayRun => ({ kind: "check", done: 0, all: ALL, step: CHECK_MS / ALL })

/** The demo's folder: withheld, being checked (the progress row), or open again (the strip). */
function useFolder(start: FolderStart) {
  const [withheld, setWithheld] = useState(!start.allowed)
  const [run, setRun] = useState<TrayRun | null>(() => (start.allowed ? checkRun() : null))
  const [done, setDone] = useState(0)
  const [asked, setAsked] = useState(false)

  // the answer comes after 600 ms; the check starts then
  useEffect(() => {
    if (!asked) return
    const t = window.setTimeout(() => {
      setAsked(false)
      setWithheld(false)
      setDone(0)
      setRun(checkRun())
    }, ALLOW_MS)
    return () => {
      window.clearTimeout(t)
    }
  }, [asked])

  // one more photo every `step` ms; at the end the row leaves and the strip is back
  useEffect(() => {
    if (!run) return
    const timers = Array.from({ length: run.all }, (_, i) =>
      window.setTimeout(
        () => {
          if (i + 1 < run.all) setDone(i + 1)
          else setRun(null)
        },
        run.step * (i + 1),
      ),
    )
    return () => {
      timers.forEach((t) => {
        window.clearTimeout(t)
      })
    }
  }, [run])

  return {
    withheld,
    run: run ? { ...run, done } : null,
    allow: () => {
      setAsked(true)
    },
  }
}

/** A scenario's demo: the whole book in Arrange with rd-frame's frame and the folder withheld (or allowed). */
export function folderAccessDemo(folder: FolderStart) {
  return function FolderAccessDemo({ start }: { start: BookStart }) {
    const [s, setS] = useState<FrameStart>(start)
    const f = useFolder(folder)
    const name = SAMPLE_BOOK.folder
    const why = folder.why
    return (
      <EditorFrame
        mode={s.mode}
        view={s.view}
        bar={
          <TopBar
            view={s.view}
            mode={s.mode}
            title={BOOK.title}
            size={BOOK.size}
            pages={BOOK.pages}
            onBack={() => setS(back)}
            onMode={(m) => setS((x) => withMode(x, m))}
            finish={f.withheld ? { state: "off", tip: finishTip(why, name) } : { state: "rest" }}
          />
        }
        table={
          s.view === "book" ? <Flatplan book={BOOK} onOpen={() => undefined} /> : viewTable(s.view, s.mode, { book: BOOK })
        }
        tray={
          s.mode === "arrange" ? (
            <Tray
              photos={SAMPLE_PHOTOS}
              folder={name}
              run={f.run}
              withheld={
                f.withheld
                  ? {
                      notice: <TrayNotice why={why} folder={name} />,
                      action: <TrayNoticeButton why={why} folder={name} onPress={f.allow} />,
                    }
                  : undefined
              }
            />
          ) : (
            <TrayLine photos={SAMPLE_PHOTOS} run={f.run} onShow={() => setS((x) => withMode(x, "arrange"))} />
          )
        }
      />
    )
  }
}
