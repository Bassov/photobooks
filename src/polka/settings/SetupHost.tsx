import { useEffect, useId, useRef, useState } from 'react'
import { subdomainError, tidySubdomain } from '../../editor/hostingSetupModel'
import { type SetupFocus, SetupWayView } from '../kitSettings'
import { focusAfter, setupView, tokenKept, tokenRight } from './setupModel'
import { useSetup } from './useSetup'

/** Puts the token back in its field as if typed, so the kit's field follows it (`Continue` on): the element's own
 *  value setter (React's tracker would swallow the change), then an `input` event. Nothing else holds the token. */
function putBack(field: HTMLInputElement, token: string): void {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.call(field, token)
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

/** Setting up in steps (Designer Spec rd-prod-w7 §7 P45c; kit `settings-hosting-setup`) over the tab's setup
 *  machine. The setup token lives in its uncontrolled field only: read once at `Continue`, the field emptied in the
 *  same frame, right or wrong, and handed to the machine as an argument. While that one check runs the token is
 *  also in its closure: a check that fails saying nothing about the token (offline, a timeout, no answer;
 *  `tokenKept`) puts it back into the same field if that is still drawn and empty; refused or read, it is dropped;
 *  `Change`, the panel closed or a newer check drop it too. `Change` opens an empty field. What the first part of
 *  the address is typed as lives here; the machine keeps it tidied. */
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
  // the check that may put its token back; `Change` and leaving end it
  const round = useRef(0)
  useEffect(
    () => () => {
      round.current += 1
    },
    [],
  )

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
    const mine = ++round.current
    void setup.start(token).then(() => {
      // a failure that says nothing about the token: back into the same field, if it is still drawn and empty
      if (
        mine === round.current &&
        tokenRef.current === field &&
        field.isConnected &&
        field.value === '' &&
        tokenKept(setup.getState())
      ) {
        putBack(field, token)
      }
    })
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
      onChangeAccount={() => {
        round.current += 1
        setup.change()
      }}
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
