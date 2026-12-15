import { useEffect, useSyncExternalStore } from 'react'
import {
  createKeysMachine,
  type KeysMachine,
} from '../../editor/hosting/keysMachine'
import { exposeHostingTestApi } from '../../editor/hosting/hostingTestApi'

/* Settings › Hosting's keys machine (Designer Spec rd-prod-w7 §7 P45b, §4 P45a): one per tab, so a check that ends
   after the section or Settings was left still lands; the kept summary is read again each time the section opens. */

let machine: KeysMachine | undefined

/** The tab's keys machine, made on first use. */
export function keysMachine(): KeysMachine {
  if (machine === undefined) {
    machine = createKeysMachine()
    // e2e holds and answers its checks (dev and test-fixture builds only)
    exposeHostingTestApi(window)
  }
  return machine
}

/** The machine and its state; reads the kept summary on mount. */
export function useKeys() {
  const keys = keysMachine()
  const state = useSyncExternalStore(keys.subscribe, keys.getState)
  useEffect(() => {
    void keys.load()
  }, [keys])
  return { state, keys }
}

/** Tests: the next use makes a new machine. */
export function resetKeysForTests(): void {
  machine = undefined
}
