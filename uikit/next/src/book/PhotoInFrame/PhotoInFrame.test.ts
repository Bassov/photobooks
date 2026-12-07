import { describe, expect, it } from "vitest"
import { alongFrame } from "./PhotoInFrame"

const close = (v: { dx: number; dy: number }, dx: number, dy: number) => {
  expect(v.dx).toBeCloseTo(dx, 9)
  expect(v.dy).toBeCloseTo(dy, 9)
}

describe("alongFrame (Designer spec rd-demo-1 4.3)", () => {
  it("leaves a level frame's move as it is", () => {
    close(alongFrame(40, -12, 0), 40, -12)
  })

  it("moves the photo along a frame turned 90°: 40 px to the right is 40 px up the frame's own y", () => {
    close(alongFrame(40, 0, 90), 0, -40)
    close(alongFrame(0, 40, 90), 40, 0)
  })

  it("turns the move back by the frame's angle", () => {
    const a = (60 * Math.PI) / 180
    close(alongFrame(40, 0, 60), 40 * Math.cos(a), -40 * Math.sin(a))
    close(alongFrame(40, 0, -90), 0, 40)
    close(alongFrame(40, 10, 180), -40, -10)
  })
})
