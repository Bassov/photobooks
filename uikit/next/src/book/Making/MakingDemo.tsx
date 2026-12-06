import { useCallback, useEffect, useState } from "react"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { back, type FrameStart, withMode } from "../../frame/demo/state"
import { Table } from "../../frame/Table/Table"
import { STANDIN_INSETS, TableStandIn } from "../../frame/TableStandIn/TableStandIn"
import { TopBar } from "../../frame/TopBar/TopBar"
import { Tray } from "../../frame/Tray/Tray"
import { TrayLine } from "../../frame/TrayLine/TrayLine"
import { Flatplan } from "../Flatplan/Flatplan"
import type { BookStart } from "../demo/BookDemo"
import { BOOK } from "../demo/book"
import {
  dateOrder,
  isHeld,
  LAND,
  type MakingPhase,
  nextPhase,
  READ_MS,
  SORT,
  SORT_HALF,
  SORTED_BY_DATE,
  sortTotal,
  STILL_MS,
} from "../demo/making"
import { Making } from "./Making"

/** Where a scenario of the making opens (spec 4.1): reading with `read` of the 38 on the table (BM01: 23), or
 *  sorting with each photo half-way to its new cell (BM02). */
export type MakingStart = { phase: "read"; read: number } | { phase: "sort" }

const PHOTOS = SAMPLE_PHOTOS.map((p) => ({ id: p.id, src: p.src, ratio: p.ratio }))
const ALL = PHOTOS.length
/** The sort: into the order the photos were taken (the tray's "Date taken"). */
const BY_DATE = dateOrder(SAMPLE_PHOTOS.map((p) => p.taken))
const SORT_STATUS = { text: SORTED_BY_DATE, id: 1 }

/** The making's timeline: the still held 1.2 s (for ever under `?hold=1`), then one photo read every 160 ms, the
 *  last landed, the sort, the book. `skip` ends it at once. */
function useMaking(at: MakingStart) {
  const [phase, setPhase] = useState<MakingPhase>(at.phase)
  const [read, setRead] = useState(at.phase === "read" ? at.read : ALL)
  const [still, setStill] = useState(true)
  const [held] = useState(isHeld)
  const [fromStill] = useState(at.phase === "sort")

  useEffect(() => {
    if (held) return
    const t = window.setTimeout(() => {
      setStill(false)
    }, STILL_MS)
    return () => {
      window.clearTimeout(t)
    }
  }, [held])

  useEffect(() => {
    if (still || phase === "book") return
    const next = () => {
      setPhase(nextPhase)
    }
    const t =
      phase === "read"
        ? read < ALL
          ? window.setTimeout(() => {
              setRead((r) => r + 1)
            }, READ_MS)
          : window.setTimeout(next, LAND.ms)
        : // the sort from its still has the rest of each photo's way to go
          window.setTimeout(next, fromStill ? SORT.ms * (1 - SORT_HALF) + SORT.after : sortTotal(ALL))
    return () => {
      window.clearTimeout(t)
    }
  }, [still, phase, read, fromStill])

  const skip = useCallback(() => {
    setRead(ALL)
    setPhase("book")
  }, [])

  // a key or a click anywhere does what Skip does (hand-off 4.1)
  const making = phase !== "book"
  useEffect(() => {
    if (!making) return
    window.addEventListener("keydown", skip)
    window.addEventListener("pointerdown", skip)
    return () => {
      window.removeEventListener("keydown", skip)
      window.removeEventListener("pointerdown", skip)
    }
  }, [making, skip])

  return { phase, read, still: at.phase === "read" ? at.read : ALL, sortHeld: still, making, skip }
}

/** The demo of a making scenario (rd-book B17): rd-frame's frame with the bar in its making state and `Skip`, the
 *  tray's reading row, the contact sheet on the table, `Sorted by date taken` on the status line while it sorts;
 *  then the whole book, the bar awake and rd-frame's toast. B18 puts the flight between the sort and the book. */
export function makingDemo(at: MakingStart) {
  return function MakingDemo({ start }: { start: BookStart }) {
    const [s, setS] = useState<FrameStart>(start)
    const m = useMaking(at)
    const run = m.making ? { kind: "read" as const, done: m.read, all: ALL, step: READ_MS } : null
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
            onMode={(mode) => setS((x) => withMode(x, mode))}
            making={{ on: m.making, onSkip: m.skip }}
          />
        }
        table={
          m.making ? (
            <Table insets={STANDIN_INSETS} camera={false} status={m.phase === "sort" ? SORT_STATUS : null}>
              <Making
                photos={PHOTOS}
                read={m.read}
                still={m.still}
                sorted={m.phase === "sort" ? BY_DATE : null}
                held={m.sortHeld}
              />
            </Table>
          ) : s.view === "book" ? (
            <Flatplan book={BOOK} onOpen={() => undefined} />
          ) : (
            <TableStandIn view={s.view} />
          )
        }
        tray={
          s.mode === "arrange" ? (
            <Tray photos={SAMPLE_PHOTOS} folder={SAMPLE_BOOK.folder} run={run} />
          ) : (
            <TrayLine photos={SAMPLE_PHOTOS} run={run} onShow={() => setS((x) => withMode(x, "arrange"))} />
          )
        }
      />
    )
  }
}
