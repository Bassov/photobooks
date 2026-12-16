import { Button, Tooltip, TooltipTrigger } from '../kit'

/* The button that starts a row card's run, as the kit's `finish/Cards/shared` draws it (held back from the door
   until the kit's cards pass the product's `exactOptionalPropertyTypes`). */

/** The card's button that starts its run; while the other upload runs it is rd-foundation's disabled command,
 *  `aria-disabled` and still in the Tab order, its tooltip says what it waits for (hand-off 4.4, IP08, SE07). */
export function Starts({
  waits,
  tip,
  onPress,
  children,
}: {
  waits: boolean
  tip: string
  onPress: () => void
  children: string
}) {
  if (waits) {
    return (
      <TooltipTrigger>
        <Button aria-disabled="true" data-autofocus="">
          {children}
        </Button>
        <Tooltip label={tip} />
      </TooltipTrigger>
    )
  }
  return (
    <Button data-autofocus="" onPress={onPress}>
      {children}
    </Button>
  )
}
