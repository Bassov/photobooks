import { useEffect, useRef } from "react"
import "../site/engine.css"
import "../site/book3d.css"
import { Book3D, POSES, setCamera, type PoseName } from "../site/book3d"
import { displaySpineCm, spineWidthCm } from "../site/engine"
import { siteRoot } from "../site/root"
import { creditOf, OWNER, photosById, sets } from "./books"

const rad = (d: number) => (d * Math.PI) / 180
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// SH01 at 1440 × 900: the room between the demo's header and its label (measured, spec rd-shelf out/measure.json
// `demo-1440` `.room`). The shelf page that draws them is item H2's; until then the room is given here.
const ROOM = { top: 71.14, bottom: 693.88, h: 622.73 }
const W = 1440

/* The demo's row sums for the book in hand, shut (Studio shelf/app.js `layout()`, mode "row", 206–330, and
   `applyPoses()` z 34), for the newest of the eight in hand: one scale for every book, the hand's 1.12, the long
   lens of the row. The same numbers H2's `site/shelf.ts` will lay the row out with. */
function handPlace() {
  const books = sets.eight()
  const fy = POSES.facing.ry,
    HAND = 1.12,
    ROW_P = 5600
  // the spine as the row draws it (Book3D's spineCm with the demo's minSpineCm)
  const spineCm = (b: (typeof books)[number]) => Math.max(displaySpineCm(b), spineWidthCm(b))
  const maxHcm = Math.max(...books.map((b) => b.page.h))
  const kOf = (b: (typeof books)[number]) => Math.min(HAND, maxHcm / b.page.h)
  const sel = books[0]
  const K = kOf(sel)
  const fcm = (sel.page.w * Math.cos(rad(fy)) + spineCm(sel) * Math.sin(rad(fy)) + sel.page.w * 0.3) * K
  const othersCm = books.slice(1).reduce((s, b) => s + spineCm(b), 0)
  const widest =
    Math.max(...books.map((b) => (b.page.w * Math.cos(rad(fy)) + b.page.w * 0.3 + spineCm(b)) * kOf(b) - spineCm(b))) +
    books.reduce((s, b) => s + spineCm(b), 0)
  const cm = clamp(Math.min((ROOM.h - 82) / maxHcm, (W - 96) / widest), 5, 32)
  const gapPx = 2
  const total = othersCm * cm + fcm * cm + gapPx * (books.length - 1)
  const ground = ROOM.bottom - 52
  const cam = { P: ROW_P, ox: W / 2, oy: ground - maxHcm * cm * 0.56 }
  return { book: sel, cm, K, ground, cam, x0: (W - total) / 2, fy }
}

/** One book in one pose at the place SH01 holds it in hand (the hidden scenarios of item H1). */
export default function PoseStage({ pose }: { pose: PoseName }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = ref.current
    if (!host) return
    const root = siteRoot(host)
    const shadows = document.createElement("div")
    shadows.className = "ps-b3d-shadows"
    const stage = document.createElement("div")
    stage.className = "ps-b3d-stage"
    host.append(shadows, stage)

    const { book, cm, K, ground, cam, x0, fy } = handPlace()
    const b = new Book3D({ book, photosById, author: OWNER.name, credit: creditOf(book), shadowLayer: shadows, minSpineCm: displaySpineCm(book), pagesToShow: 12 })
    stage.append(b.el)
    setCamera(stage, cam)
    host.style.setProperty("--b3d-year", clamp(cm * 0.56, 7.5, 11).toFixed(1) + "px")
    b.setSize(cm)
    if (pose === "spine") {
      const spineRy = (cx: number) => 90 - 0.88 * ((Math.atan((cx - cam.ox) / cam.P) * 180) / Math.PI)
      b.setPose("spine", { immediate: true })
      b.to({ x: x0 + b.T / 2, y: ground, sc: 1, ry: spineRy(x0 + b.T / 2) }, { immediate: true })
    } else {
      if (pose === "ajar" || pose === "flat") b.mountLeaves()
      b.setPose(pose, { immediate: true })
      b.to({ x: x0 + b.W * K * 0.15 + ((b.T * K) / 2) * Math.sin(rad(fy)), y: ground, sc: K, z: 34 }, { immediate: true })
    }
    return () => {
      b.destroy()
      shadows.remove()
      stage.remove()
      root.destroy()
    }
  }, [pose])
  return <div ref={ref} className="pk-site" data-pose={pose} style={{ width: W, height: 900, background: "var(--paper)" }} />
}
