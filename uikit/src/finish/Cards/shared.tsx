import { useEffect, useRef } from "react"
import { Button } from "../../ui/Button/Button"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"

/* What the three Finish cards share: a card's run as drawn, the focus on a change of state, the button that
   starts a run, and the buttons drawn off. */

/** A card running: its percent and the step it says (`Page 12 of 110`, `Uploading changed files`). */
export interface CardRun {
  at: "run"
  pct: number
  step: string
}

/** A button drawn off: its label is in `off` (a place not built yet). Undefined, not false, when it is on. */
export const isOff = (off: readonly string[] | undefined, label: string): true | undefined =>
  off?.includes(label) === true ? true : undefined

/** When a card changes state, the focus goes to its button, or to its first link where it has none (spec 4.1). */
export function useFocusOnState(at: string) {
  const card = useRef<HTMLElement>(null)
  const was = useRef(at)
  useEffect(() => {
    if (was.current === at) return
    was.current = at
    const root = card.current
    const to = root?.querySelector<HTMLElement>("[data-autofocus]") ?? root?.querySelector<HTMLElement>(".pk-link")
    to?.focus({ preventScroll: true })
  }, [at])
  return card
}

/** A button that starts a run while the other upload runs (hand-off 4.4): rd-foundation's disabled command,
 *  `aria-disabled` and still in the Tab order, its tooltip says what it waits for. */
function Waiting({ tip, children }: { tip: string; children: string }) {
  return (
    <TooltipTrigger>
      <Button aria-disabled="true" data-autofocus="">
        {children}
      </Button>
      <Tooltip label={tip} />
    </TooltipTrigger>
  )
}

/** The card's button that starts its run: off while the other upload runs. */
export function Starts({
  waits,
  tip,
  off,
  onPress,
  children,
}: {
  waits: boolean
  tip: string
  off?: readonly string[]
  onPress: () => void
  children: string
}) {
  if (waits) return <Waiting tip={tip}>{children}</Waiting>
  return (
    <Button data-autofocus="" isDisabled={isOff(off, children)} onPress={onPress}>
      {children}
    </Button>
  )
}
