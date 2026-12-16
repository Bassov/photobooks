import { useSyncExternalStore } from 'react'
import {
  createSetupMachine,
  type SetupMachine,
} from '../../editor/hosting/setupMachine'
import { keysMachine } from './useKeys'

/* Settings › Hosting's setup machine (Designer Spec rd-prod-w7 §7 P45c): one per tab, so a setup that runs goes on
   when the section or Settings is left, and coming back shows the row it is at. A reload ends it (today's rule).
   Once the key is kept, the keys machine reads the summary again (the kept key's page) and the setup goes back to
   an empty step 1 for the next time. */

let machine: SetupMachine | undefined

/** The tab's setup machine, made on first use. */
export function setupMachine(): SetupMachine {
  if (machine === undefined) {
    const made = createSetupMachine({
      onDone: async () => {
        await keysMachine().load()
        made.change()
      },
    })
    machine = made
  }
  return machine
}

/** The machine and its state. */
export function useSetup() {
  const setup = setupMachine()
  const state = useSyncExternalStore(setup.subscribe, setup.getState)
  return { state, setup }
}

/** Tests: the next use makes a new machine. */
export function resetSetupForTests(): void {
  machine = undefined
}
