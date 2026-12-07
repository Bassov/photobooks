import { useEffect, useRef, useState } from "react"
import { Link } from "../../ui/Link/Link"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import type { Place } from "../places"
import { COMMAND, kindOf, NOTE_MS, standingAt, textOf, type SayKey } from "../say"
import { backToPolka, type Said } from "../session"

/** The kit's tooltip delay (`TooltipTrigger`, 300 ms). */
const TIP_DELAY = 300

/** What the line says now: the note while it stands (6 s, until another replaces it; a jump clears it), then the
 *  place's standing line, if it has one (spec 3). */
function useShown(line: Said | null, place: Place): { key: SayKey; host?: string; n: number } | null {
  const [over, setOver] = useState(0)
  const note = line !== null && kindOf(line.key) === "note" && line.n !== over ? line : null
  const n = note?.n
  useEffect(() => {
    if (n === undefined) return
    const t = setTimeout(() => {
      setOver(n)
    }, NOTE_MS)
    return () => {
      clearTimeout(t)
    }
  }, [n])
  if (note) return note
  const stand = standingAt(place)
  return stand === null ? null : { key: stand, n: 0 }
}

/** The pointer over a line cut by its ellipsis opens the kit's tooltip with all of it, after the kit's delay. */
function useCutTip(el: HTMLParagraphElement | null, text: string) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!el) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const enter = () => {
      clearTimeout(timer)
      if (el.scrollWidth <= el.clientWidth) return
      timer = setTimeout(() => {
        setOpen(true)
      }, TIP_DELAY)
    }
    const leave = () => {
      clearTimeout(timer)
      setOpen(false)
    }
    el.addEventListener("pointerenter", enter)
    el.addEventListener("pointerleave", leave)
    return () => {
      clearTimeout(timer)
      el.removeEventListener("pointerenter", enter)
      el.removeEventListener("pointerleave", leave)
    }
  }, [el, text])
  return [open, setOpen] as const
}

/** The one line in which the demo speaks: `role="status"`, one line, cut with an ellipsis. A note in `--ink` 500
 *  comes in over 120 ms; a standing line in `--ink-2` 400 carries its command 10 px after the words, in the wide
 *  form only (narrower, the command is in `…`). Under 720 it is visually hidden, still announced. */
export function StripLine({ line, place, command }: { line: Said | null; place: Place; command: boolean }) {
  const shown = useShown(line, place)
  const text = shown ? textOf(shown.key, shown.host === undefined ? {} : { host: shown.host }) : ""
  const kind = shown ? kindOf(shown.key) : undefined
  const cmd = shown && kind === "stand" && command ? COMMAND[shown.key] : undefined
  const ref = useRef<HTMLParagraphElement | null>(null)
  const [el, setEl] = useState<HTMLParagraphElement | null>(null)
  const [tip, setTip] = useCutTip(el, text)
  return (
    <>
      <p
        ref={(node) => {
          ref.current = node
          setEl(node)
        }}
        className="pk-demo-line"
        role="status"
        data-key={shown?.key}
        data-kind={kind}
      >
        {shown ? (
          <span key={shown.n} className="pk-demo-words">
            {text}
          </span>
        ) : null}
        {cmd ? (
          <Link className="pk-demo-cmd" onPress={backToPolka}>
            {cmd}
          </Link>
        ) : null}
      </p>
      <TooltipTrigger isOpen={tip && text !== ""} onOpenChange={setTip}>
        <Tooltip triggerRef={ref} label={text} placement="bottom" offset={8} />
      </TooltipTrigger>
    </>
  )
}
