import { describe, expect, it } from "vitest"
import * as demo from "../demo/order"
import type { DesignFrame } from "../types"
import { atBack, atFront, layerOf, moved, stacked, stackOf } from "./order"

const frame = (id: string): DesignFrame => ({ id, kind: "text", x: 0, y: 0, w: 0.1, h: 0.1 }) as DesignFrame

const STACK = ["a", "b", "c", "d"] as const

describe("order", () => {
  it("says which selection stands at the back or the front", () => {
    expect(atBack(STACK, ["b", "a"])).toBe(true)
    expect(atBack(STACK, ["b"])).toBe(false)
    expect(atFront(STACK, ["d", "c"])).toBe(true)
    expect(atFront(STACK, ["c"])).toBe(false)
    expect(atBack(STACK, [])).toBe(false)
    expect(atFront(STACK, [])).toBe(false)
  })

  it("counts the layer from the back", () => {
    expect(layerOf(STACK, "a")).toBe("layer 1 of 4")
    expect(layerOf(STACK, "d")).toBe("layer 4 of 4")
  })

  it("moves a group to an end in its own order, or one step past the next frame not selected", () => {
    expect(moved(STACK, ["c", "a"], "front")).toEqual(["b", "d", "a", "c"])
    expect(moved(STACK, ["d", "b"], "back")).toEqual(["b", "d", "a", "c"])
    expect(moved(STACK, ["a", "b"], "forward")).toEqual(["c", "a", "b", "d"])
    expect(moved(STACK, ["c", "d"], "backward")).toEqual(["a", "c", "d", "b"])
    expect(moved(STACK, ["d"], "forward")).toEqual(STACK)
    expect(moved(STACK, ["a"], "backward")).toEqual(STACK)
  })

  it("keeps the stack in step with the frames and paints them back first", () => {
    expect(stackOf(STACK, ["e", "c", "a"].map(frame))).toEqual(["a", "c", "e"])
    expect(stacked(["c", "a", "b"].map(frame), ["b", "c", "a"]).map((f) => f.id)).toEqual(["b", "c", "a"])
  })

  it("is what the demo's path re-exports", () => {
    expect(demo.moved).toBe(moved)
    expect(demo.layerOf).toBe(layerOf)
  })
})
