import { useEffect, useRef } from 'react'

/** When a row card changes state the focus goes to its button, or to its first link where it has none (the kit's
 *  `finish/Cards/shared` `useFocusOnState`, spec 4.1). */
export function useFocusOnState(at: string) {
  const card = useRef<HTMLElement>(null)
  const was = useRef(at)
  useEffect(() => {
    if (was.current === at) return
    was.current = at
    const root = card.current
    const to =
      root?.querySelector<HTMLElement>('[data-autofocus]') ??
      root?.querySelector<HTMLElement>('.pk-link')
    to?.focus({ preventScroll: true })
  }, [at])
  return card
}
