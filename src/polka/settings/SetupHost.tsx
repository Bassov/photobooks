import { useEffect, useId, useRef, useState } from 'react'
import { subdomainError, tidySubdomain } from '../../editor/hostingSetupModel'
import { type SetupFocus, SetupWayView } from '../kitSettings'
import { focusAfter, setupView, tokenRight } from './setupModel'
import { useSetup } from './useSetup'

/** Setting up in steps (Designer Spec rd-prod-w7 §7 P45c; kit `settings-hosting-setup`) over the tab's setup
 *  machine. The setup token lives in its uncontrolled field only: read once at `Continue`, the field emptied in the
 *  same frame, right or wrong, and handed to the machine as an argument; `Change` opens an empty field. What the
 *  first part of the address is typed as lives here; the machine keeps it tidied. */
export function SetupHost({
  swap,
  idBase,
}: {
  swap: () => void
  /** The fields' id base (Hosting's, so it can put the focus in the token field after `Forget key`). */
  idBase?: string
}) {
  const { state, setup } = useSetup()
  const own = useId()
  const base = idBase ?? own
  const idOf = (name: SetupFocus) => `${base}-${name}`
  const tokenRef = useRef<HTMLInputElement | null>(null)
  const [typed, setTyped] = useState(state.first)
  const [firstWrong, setFirstWrong] = useState(false)

  const was = useRef(state)
  useEffect(() => {
    const before = was.current
    was.current = state
    const to = focusAfter(before, state)
    if (to !== undefined) document.getElementById(`${base}-${to}`)?.focus()
  }, [state, base])

  const check = () => {
    const field = tokenRef.current
    // a stop's `Check again` (R2 off, no domain): the client the token built is kept in the machine
    if (field === null) {
      void setup.checkAgain()
      return
    }
    const token = field.value
    field.value = ''
    void setup.start(token)
  }

  const view = setupView(state)
  return (
    <SetupWayView
      step={view.step}
      checking={view.checking}
      stop={view.stop}
      fail={view.fail}
      account={view.account}
      waiting={view.waiting}
      first={typed}
      domain={state.zone}
      domains={view.domains}
      firstWrong={firstWrong}
      addressRight={view.addressRight}
      lines={view.lines}
      site={view.site}
      rows={view.rows}
      at={view.at}
      reason={view.reason}
      hrefs={view.hrefs}
      tokenRef={tokenRef}
      tokenRight={tokenRight}
      idOf={idOf}
      onCheck={check}
      onChangeAccount={setup.change}
      onFirst={(value) => {
        setTyped(value)
        setup.setAddress({ first: value })
        if (firstWrong) {
          setFirstWrong(subdomainError(tidySubdomain(value)) !== undefined)
        }
      }}
      onFirstLeave={() => {
        const tidy = tidySubdomain(typed)
        setTyped(tidy)
        setFirstWrong(subdomainError(tidy) !== undefined)
      }}
      onDomain={(zone) => {
        setup.setAddress({ zone })
      }}
      onSetUp={() => {
        void setup.run()
      }}
      onChangeAddress={setup.cancel}
      onRetry={() => {
        void setup.retry()
      }}
      swap={swap}
    />
  )
}
