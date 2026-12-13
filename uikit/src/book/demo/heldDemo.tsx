import type { ComponentType } from "react"
import type { HoldRule } from "../../core/arrival"
import { PHOTOS } from "../../sample/thailand.data"
import { PictureHold } from "../../ui/Picture/Picture"
import { BookDemo, type BookStart } from "./BookDemo"

/** The book's photos other than `there`, by id: a scenario's `late` (Designer Spec rd-demo-book-1 7). */
export const lateBut = (there: readonly string[]): readonly string[] =>
  PHOTOS.map((p) => p.id).filter((id) => !there.includes(id))

/** A scenario's demo with its pictures held (Designer Spec rd-demo-book-1 2.3): the frame from the scenario's
 *  start, inside `PictureHold`, so it looks the same with and without a network. */
export function heldDemo(rule: HoldRule): ComponentType<{ start: BookStart }> {
  return function HeldDemo({ start }: { start: BookStart }) {
    return (
      <PictureHold late={rule.late} fail={rule.fail}>
        <BookDemo start={start} />
      </PictureHold>
    )
  }
}
