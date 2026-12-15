import { createContext, useContext } from 'react'
import { ToastQueue } from '../kit'

/** What the Settings screen gives its sections: its own toast region's queue and the holder its questions stand
 *  in (a `.pk-start` with no box at the screen's root, so a question's scrim covers the whole of Settings). */
export interface SettingsHost {
  toasts: ToastQueue
  ask: HTMLElement | null
}

const FALLBACK: SettingsHost = { toasts: new ToastQueue(), ask: null }

export const SettingsHostContext = createContext<SettingsHost>(FALLBACK)

export function useSettingsHost(): SettingsHost {
  return useContext(SettingsHostContext)
}
