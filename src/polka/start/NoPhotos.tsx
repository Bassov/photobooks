import { useEffect } from 'react'
import { NoPhotosScreen } from '../kitStart'
import type { MakeBook, NoPhotosFound } from './useMakeBook'

export interface NoPhotosProps {
  found: NoPhotosFound
  make: Pick<MakeBook, 'choose' | 'back'>
}

/** The picked folder has no photo (Designer Spec rd-prod-w1 §8, kit
 *  `book-making` "No photos"): no book was made, Start's screen stands. The
 *  screen replaces the step that was pressed, so the focus goes on to its
 *  yellow button (the kit's `moved` rule). No wrapper: the kit's screen is
 *  the child of Start's body, as in the kit. */
export function NoPhotos({ found, make }: NoPhotosProps) {
  useEffect(() => {
    document
      .querySelector<HTMLElement>('.pk-nophotos .pk-btn[data-form="main"]')
      ?.focus()
  }, [found])

  return (
    <NoPhotosScreen
      folder={found.folder}
      files={found.files}
      onChoose={make.choose}
      onBack={make.back}
    />
  )
}
