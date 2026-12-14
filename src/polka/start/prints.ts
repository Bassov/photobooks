import type { LoosePrint } from '../kitStart'

/** The kit's sample host (`uikit/src/sample`): the same pictures, from the same address. */
export const SAMPLE_HOST =
  'https://polka-demo-photos.photobooks-bassov.workers.dev/4a13e4286770'

/** A sample photograph at 640 and its tone: photo content (the kit's
 *  `toneOf`), not a chrome colour, so it is data, written as `#rrggbb`. */
const print = (
  id: string,
  tone: number,
  rest: Omit<LoosePrint, 'src' | 'tone'>,
): LoosePrint => ({
  src: `${SAMPLE_HOST}/${id}-640.webp`,
  // six hex digits each (the test equals the kit's value)
  tone: `#${tone.toString(16)}`,
  ...rest,
})

/** The three loose prints around the first run's empty book: the kit's `PRINTS`
 *  (`uikit/src/start/demo/library.ts`), copied (Designer Spec rd-prod-w1 §5). A
 *  print that does not arrive keeps its tone and says nothing. */
export const FIRST_RUN_PRINTS: readonly LoosePrint[] = [
  print('03', 0x454232, { ratio: 1.333, w: 17, x: -7, y: 74, r: -7 }),
  print('11', 0x567c98, { ratio: 0.667, w: 10, x: 91, y: -24, r: 6 }),
  print('08', 0x755a38, { ratio: 1.333, w: 15, x: 92, y: 78, r: 4 }),
]
