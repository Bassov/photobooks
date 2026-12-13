import { useEffect, useMemo, useState } from "react"
import { isStill } from "../start/demo/state"
import { walkOf } from "./joins"
import { BookPart } from "./parts/BookPart"
import { SettingsPart } from "./parts/SettingsPart"
import { SitePart } from "./parts/SitePart"
import { StartPart } from "./parts/StartPart"
import { UnsupportedPart } from "./parts/UnsupportedPart"
import { SizePopoverContext } from "../frame/SizeButton/sizePopover"
import { useSession, type Session } from "./session"
import { sizePopoverOf } from "./sizePopover"
import { WalkContext } from "./walk"
import "./Product.css"

/** `--t-move`: how long both parts stand in the window (Designer spec rd-demo 4.4). */
const MOVE_MS = 240

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches

/** A part is mounted afresh for another screen or after a jump; the walk's joins (X5 on) keep it. */
const partKey = (s: Session) => `${s.screen}:${String(s.jumps)}`

/** The whole screen the session names. A part starts from the session as it was when it mounted. */
function Part({ s }: { s: Session }) {
  switch (s.screen) {
    case "start":
      return <StartPart s={s} />
    case "book":
      return <BookPart s={s} />
    case "settings":
      return <SettingsPart s={s} />
    case "site":
      return <SitePart />
    case "unsupported":
      return <UnsupportedPart />
  }
}

interface Shown {
  key: string
  s: Session
}

/** The product's window (Designer spec rd-demo 2, 4.4): the part of the session's screen. On a change both parts
 *  stand stacked for `--t-move`, the old one `inert` going out, the new one coming in; then the old one unmounts.
 *  Reduced motion and `still=1`: a cut. */
export function Product() {
  const s = useSession()
  const key = partKey(s)
  const [shown, setShown] = useState<Shown>({ key, s })
  const [leaving, setLeaving] = useState<Shown | null>(null)
  if (shown.key !== key) {
    setLeaving(isStill() || reduced() ? null : shown)
    setShown({ key, s })
  }
  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => {
      setLeaving(null)
    }, MOVE_MS)
    return () => {
      clearTimeout(t)
    }
  }, [leaving])
  const parts = leaving ? [leaving, shown] : [shown]
  // the stages' demos in the window call the walk's joins instead of their stubs (spec 4.5)
  const walk = useMemo(() => walkOf(s), [s])
  // the size button opens Book settings on the session's book at every place that shows the top bar
  const pop = useMemo(() => sizePopoverOf(s), [s])
  return (
    <WalkContext.Provider value={walk}>
    <SizePopoverContext.Provider value={pop}>
    <div className="pk-demo-product">
      {parts.map((p) => {
        const old = p === leaving
        return (
          <div
            key={p.key}
            className="pk-demo-part"
            data-screen={p.s.screen}
            data-leaving={old ? "" : undefined}
            data-coming={leaving && !old ? "" : undefined}
            inert={old}
          >
            <Part s={p.s} />
          </div>
        )
      })}
    </div>
    </SizePopoverContext.Provider>
    </WalkContext.Provider>
  )
}
