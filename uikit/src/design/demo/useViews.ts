import { useEffect, useState } from "react"
import type { Key } from "react-aria-components"
import type { DesignStart, DesignView } from "./state"
import { onSpread } from "./useSelection"

/** Where the switches are remembered: per scenario, for the tab's life (the kit's own memory, as the index's). */
const STORE = "pk-design-views/"

function read(memo: string | undefined): Key[] | null {
  if (memo === undefined) return null
  try {
    const raw = sessionStorage.getItem(STORE + memo)
    const v: unknown = raw === null ? null : JSON.parse(raw)
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === "string") : null
  } catch {
    return null
  }
}

/** A switch's key chord (spec 4.12): `Ctrl '` grid, `Ctrl ;` guides, `Shift S` snap, `Shift R` rulers. */
export function viewOfKey(e: Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">): DesignView | null {
  if (e.altKey) return null
  const ctrl = e.ctrlKey || e.metaKey
  if (ctrl && !e.shiftKey) {
    if (e.key === "'" || e.code === "Quote") return "grid"
    if (e.key === ";" || e.code === "Semicolon") return "guides"
    return null
  }
  if (ctrl || !e.shiftKey) return null
  if (e.code === "KeyS" || e.key === "S") return "snap"
  if (e.code === "KeyR" || e.key === "R") return "rulers"
  return null
}

/** Design's four view switches (Designer spec rd-design 4.0, 4.7 hand-off "The view switches", 4.12): the bar's
 *  selection, its key chords on the spread, and the state kept for the scenario: a reload of it starts from the
 *  switches as they were left. The switches change the view only, never the book. */
export function useViews(start: DesignStart, memo?: string) {
  const [views, setViews] = useState<Set<Key>>(() => new Set(read(memo) ?? start.views))

  useEffect(() => {
    if (memo === undefined) return
    try {
      sessionStorage.setItem(STORE + memo, JSON.stringify([...views]))
    } catch {
      // a kit without storage forgets them; nothing else changes
    }
  }, [memo, views])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !onSpread(e.target)) return
      const v = viewOfKey(e)
      if (v === null) return
      e.preventDefault()
      setViews((s) => {
        const next = new Set(s)
        if (next.has(v)) next.delete(v)
        else next.add(v)
        return next
      })
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [])

  return [views, setViews] as const
}
