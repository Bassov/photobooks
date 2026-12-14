import { useRef, useState } from 'react'
import type { ToastQueue } from '../kit'
import { PHOTOS } from '../kitSample'
import { openSampleBook } from '../sample/openSampleBook'
import { START_ERROR_KEY } from './startState'

/** The sample line's words beside the link (the kit's A01, A02). */
export const SAMPLE_FACTS = `${String(PHOTOS.length)} photos, nothing is saved`

/** The toast of a sample that did not open (Designer Spec rd-prod-w1 §9 P08b). */
export const SAMPLE_FAILED =
  'The sample trip did not load. Check the connection and try again.'

export interface Sample {
  /** The sample is being read: the link is off. */
  opening: boolean
  /** `Try the sample trip`. */
  open: () => void
}

/** Start's sample trip (Designer Spec rd-prod-w1 §9 P08b): one open at a
 *  time; an opened sample puts the session on the editor with no library,
 *  anything else is the sample's toast and Start stays. */
export function useSample(toasts: ToastQueue): Sample {
  const [opening, setOpening] = useState(false)
  const busy = useRef(false)

  const fail = () => {
    toasts.add({ key: START_ERROR_KEY, text: SAMPLE_FAILED })
  }

  const open = () => {
    if (busy.current) {
      return
    }
    busy.current = true
    setOpening(true)
    void openSampleBook()
      .then((result) => {
        if (!result.ok) {
          fail()
        }
      }, fail)
      .finally(() => {
        busy.current = false
        setOpening(false)
      })
  }

  return { opening, open }
}
