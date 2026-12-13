import { samplePhoto } from "../../book/demo/book"
import { TITLE_BOX } from "../../book/demo/paper"
import { TRAY } from "../../sample/thailand.data"
import type { DesignScenario } from "../scenarios"
import { type DesignFrame, SPREAD_MM, TEXT_LINES } from "./spreads"

/* The frames rd-design's scenarios draw more on pages 7–8 (Designer Spec rd-demo-book 4, rule R2 "more than two
   frames on the spread", "Design scenarios: more frames are drawn in the scenario and filled from 88, 89, 90"). The
   book's own spread has two (05 `hero`, 06 `s1`); a scenario that selects, groups, stacks or types into more adds
   these, in the places the mock-ups drew them where the paper is free enough: `s2` (88) and the empty `hand-1` under
   the old grid's row 2, the Title on page 8 (`book/demo/paper.ts` `TITLE_BOX`, its lines `TITLE_LINES`), and `tall`
   (90, upright) in page 8's free column beside 06, its top and bottom on 06's. Kit only. */

const mm = (x: number, y: number, w: number, h: number) => ({
  x: x / SPREAD_MM.w,
  y: y / SPREAD_MM.h,
  w: w / SPREAD_MM.w,
  h: h / SPREAD_MM.h,
})

const [P88 = "88", P89 = "89", P90 = "90"] = TRAY

/** The tray's photographs the scenarios place: 88 and 90 on the spread, 89 left for a drop. */
export const MORE_PHOTOS = { s2: P88, tall: P90, spare: P89 } as const

/** The four frames a scenario adds to pages 7–8, in the stack's order. */
export const MORE_7_8: readonly DesignFrame[] = [
  { id: "s2", kind: "photo", ...mm(182, 107.5, 77, 84.5), photo: samplePhoto(MORE_PHOTOS.s2) },
  { id: "tall", kind: "photo", ...mm(482.4, 18.9, 59.6, 172.2), photo: samplePhoto(MORE_PHOTOS.tall) },
  { id: "hand-1", kind: "empty", ...mm(301, 107.5, 77, 84.5) },
  { id: "text", kind: "text", ...TITLE_BOX, lines: TEXT_LINES, textStyle: "title" },
]

const MORE_IDS = new Set(MORE_7_8.map((f) => f.id))

/** Pages 7–8 with the scenario's frames: the book's own and `MORE_7_8`. */
export const withMoreFrames = (frames: readonly DesignFrame[]): DesignFrame[] => [
  ...frames.filter((f) => !MORE_IDS.has(f.id)),
  ...MORE_7_8,
]

/** A file's scenarios with `MORE_7_8` added on pages 7–8 (before the scenario's own `extra`); a scenario that hands
 *  its own `frames` builds them with `withMoreFrames`. */
export function withMore(list: readonly DesignScenario[]): readonly DesignScenario[] {
  return list.map((s) =>
    s.start.spread !== 3 || s.start.frames
      ? s
      : { ...s, start: { ...s.start, extra: [...MORE_7_8, ...(s.start.extra ?? [])] } },
  )
}
