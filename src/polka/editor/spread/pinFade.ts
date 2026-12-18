/**
 * Starts `el`'s opacity transition now, on the document timeline's frame the gesture is let go in. Chrome otherwise
 * starts a composited transition on the frame after the style change, a frame or more behind the release (Designer
 * parity rd-prod-w2 M325: ≈0.10 at +200 ms of a 240 ms fade). No element or no transition: nothing.
 */
export function pinFade(el: Element | null | undefined): void {
  // jsdom has no Web Animations
  if (!el || !('getAnimations' in el)) return
  const animations = el.getAnimations()
  if (animations.length === 0) return
  const frame = document.timeline.currentTime
  const at = typeof frame === 'number' ? frame : performance.now()
  for (const animation of animations) {
    if (
      'transitionProperty' in animation &&
      animation.transitionProperty === 'opacity'
    )
      animation.startTime = at
  }
}
