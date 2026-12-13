/**
 * Whether Book settings is the inspector's context. Kit step 24: clicking the
 * book title opens it; it stays until another item (frame, spread, cover) is
 * picked, which calls `setCoverSelected`.
 */
import { createFlagStore } from './flagStore'

const selected = createFlagStore(false)

export const isBookSettingsSelected = selected.get
export const subscribeBookSettingsSelection = selected.subscribe
export const setBookSettingsSelected = selected.set
