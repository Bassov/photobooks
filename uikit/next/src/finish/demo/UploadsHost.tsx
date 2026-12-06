import { createContext, Fragment, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { PUBLISH_MS, SITE_MS, useRunClock } from "./run"
import type { FinishStart } from "./state"
import {
  afterShown,
  folderChosen,
  publishStarted,
  publishStepped,
  siteStarted,
  siteStepped,
  uploadsOf,
  type Uploads,
} from "./uploads"

/** What the row cards read and do (`FinishCards`). */
export interface UploadsApi {
  uploads: Uploads
  publish: () => void
  saveSite: () => void
  chooseFolder: () => void
  /** The cards are on an open sheet: call on mount, the returned function on unmount (the sheet closed). */
  showing: () => () => void
}

const UploadsContext = createContext<UploadsApi | null>(null)

export function useUploads(): UploadsApi {
  const api = use(UploadsContext)
  if (api === null) throw new Error("FinishCards stand inside UploadsHost")
  return api
}

/** The top bar's Finish button, which opens the sheet. */
const FINISH = ".pk-topbar [data-form='main']"

/** Holds Publish's and the website's cards above the Finish demo (Designer spec rd-finish 4.4): the sheet mounts
 *  its cards only while it is open, so their runs, a result not yet seen and the chosen folder live here. A result
 *  shown on the open sheet goes back to rest when the sheet closes.
 *  Until the Finish button opens the sheet itself (N7, `TopBar`'s `finish` prop), a press on it with the sheet
 *  closed opens the demo again with the sheet open; once the button opens the sheet, this does nothing. */
export function UploadsHost({ start, render }: { start: FinishStart; render: (start: FinishStart) => ReactNode }) {
  const [uploads, setUploads] = useState(() => uploadsOf(start))
  const [opens, setOpens] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const mounted = useRef(0)
  useRunClock(uploads.publish.at === "run" ? uploads.publish : null, PUBLISH_MS, () => {
    setUploads(publishStepped)
  })
  useRunClock(uploads.site.at === "run" ? uploads.site : null, SITE_MS, () => {
    setUploads(siteStepped)
  })
  // Strict mode mounts the cards twice in a row: the sheet counts as closed only when none stands after the
  // commit.
  const showing = useCallback(() => {
    mounted.current += 1
    return () => {
      mounted.current -= 1
      queueMicrotask(() => {
        if (mounted.current === 0) setUploads(afterShown)
      })
    }
  }, [])
  const api: UploadsApi = {
    uploads,
    publish: () => {
      setUploads(publishStarted)
    },
    saveSite: () => {
      setUploads(siteStarted)
    },
    chooseFolder: () => {
      setUploads(folderChosen)
    },
    showing,
  }
  useEffect(() => {
    const el = box.current
    if (el === null) return
    const onClick = (e: Event) => {
      if (!(e.target instanceof Element) || e.target.closest(FINISH) === null) return
      queueMicrotask(() => {
        if (el.querySelector(".pk-finish") === null) setOpens((n) => n + 1)
      })
    }
    el.addEventListener("click", onClick)
    return () => {
      el.removeEventListener("click", onClick)
    }
  }, [])
  return (
    <UploadsContext value={api}>
      <div ref={box} style={{ display: "contents" }}>
        <Fragment key={opens}>{render(opens === 0 ? start : { ...start, open: true })}</Fragment>
      </div>
    </UploadsContext>
  )
}
