import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react"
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
  /** The sheet closes after showing the cards: a result shown goes back to rest in the same commit (so the closed
   *  button and the toasts never take it for one nobody has seen). */
  shown: () => void
  /** The cards are on an open sheet: call on mount, the returned function on unmount (the sheet closed). */
  showing: () => () => void
}

const UploadsContext = createContext<UploadsApi | null>(null)

export function useUploads(): UploadsApi {
  const api = use(UploadsContext)
  if (api === null) throw new Error("FinishCards stand inside UploadsHost")
  return api
}

/** Holds Publish's and the website's cards above the Finish demo (Designer spec rd-finish 4.4): the sheet mounts
 *  its cards only while it is open, so their runs (hidden ones too: the demo's Finish button reads them, hand-off
 *  4.5), a result not yet seen and the chosen folder live here. A result shown on the open sheet goes back to rest
 *  when the sheet closes. */
export function UploadsHost({
  start,
  render,
  onUploads,
}: {
  start: FinishStart
  render: (start: FinishStart) => ReactNode
  /** Every change of the two cards after the first render (rd-demo's `keepFinish`). */
  onUploads?: (uploads: Uploads) => void
}) {
  const [uploads, setUploads] = useState(() => uploadsOf(start))
  const mounted = useRef(0)
  // the cards' own changes only: a new callback (a new walk) writes nothing back
  const kept = useRef(onUploads)
  useEffect(() => {
    kept.current = onUploads
  }, [onUploads])
  const first = useRef(uploads)
  useEffect(() => {
    if (uploads !== first.current) kept.current?.(uploads)
  }, [uploads])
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
    shown: () => {
      setUploads(afterShown)
    },
    showing,
  }
  return <UploadsContext value={api}>{render(start)}</UploadsContext>
}
