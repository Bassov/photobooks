/** React Aria floors the popover's main-axis position to a whole pixel (calculatePosition), so a
 *  field on a fractional y (fractional line heights above it) leaves the list up to 1 px short of
 *  its 4 px gap. Once the popover is placed, the list takes the error back as a sub-pixel margin
 *  on the field's side: the gap is 4 px, the popover (and its 8 px clear of the window) stays put,
 *  and the list shrinks inside it by the same amount. Rerun whenever React Aria moves it. */
export function keepListGap(pop: HTMLElement, trigger: HTMLElement | null, gap: number) {
  const list = pop.querySelector<HTMLElement>(".pk-list")
  if (!list || !trigger) return
  const t = trigger.getBoundingClientRect()
  const p = pop.getBoundingClientRect()
  const above = pop.dataset.placement === "top"
  const error = above ? p.bottom - (t.top - gap) : t.bottom + gap - p.top
  const snap = error > 0 && error < 1 ? `${error}px` : ""
  list.style.marginTop = above ? "" : snap
  list.style.marginBottom = above ? snap : ""
}

/** Callback ref for the popover: fixes the gap now and after every move React Aria makes. */
export function listGapRef(trigger: { current: HTMLElement | null }, gap: number) {
  return (pop: HTMLElement | null) => {
    if (!pop) return
    const run = () => keepListGap(pop, trigger.current, gap)
    run()
    const watch = new MutationObserver(run)
    watch.observe(pop, { attributes: true, attributeFilter: ["style", "data-placement"] })
    return () => watch.disconnect()
  }
}
