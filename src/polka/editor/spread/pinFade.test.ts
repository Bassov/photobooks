import { afterEach, describe, expect, it, vi } from 'vitest'
import { pinFade } from './pinFade'

/** An element whose running animations are `animations`. */
function withAnimations(animations: object[]): Element {
  return { getAnimations: () => animations } as unknown as Element
}

/** The document timeline's time now (`null`: inactive). */
function timelineAt(time: number | null) {
  vi.spyOn(document, 'timeline', 'get').mockReturnValue({
    currentTime: time,
  } as DocumentTimeline)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('pinFade', () => {
  it("starts the element's opacity transition at the timeline's frame; other animations keep theirs", () => {
    timelineAt(850)
    const fade = { transitionProperty: 'opacity', startTime: 900 }
    const slide = { transitionProperty: 'translate', startTime: 900 }
    const keyframes = { animationName: 'pk-status-in', startTime: 900 }
    pinFade(withAnimations([keyframes, slide, fade]))
    expect(fade.startTime).toBe(850)
    expect(slide.startTime).toBe(900)
    expect(keyframes.startTime).toBe(900)
  })

  it('with no timeline time, at the clock now', () => {
    timelineAt(null)
    vi.spyOn(performance, 'now').mockReturnValue(1234)
    const fade = { transitionProperty: 'opacity', startTime: 900 }
    pinFade(withAnimations([fade]))
    expect(fade.startTime).toBe(1234)
  })

  it('does nothing with no element, an element that cannot list its animations, or none running', () => {
    const timeline = vi.spyOn(document, 'timeline', 'get')
    pinFade(null)
    pinFade(undefined)
    pinFade({} as Element)
    pinFade(withAnimations([]))
    expect(timeline).not.toHaveBeenCalled()
  })
})
