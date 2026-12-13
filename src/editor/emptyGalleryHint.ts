import { createFlagStore } from './flagStore'

const noPhotosFound = createFlagStore(false)

export const getNoPhotosFoundHint = noPhotosFound.get
export const setNoPhotosFoundHint = noPhotosFound.set
export const subscribeNoPhotosFoundHint = noPhotosFound.subscribe

/** Test / reset seam. */
export const resetNoPhotosFoundHint = noPhotosFound.reset
