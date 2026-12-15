import { useRef, useState } from "react"
import { SetupWayView, type SetupFocus } from "../Hosting/SetupWayView"
import {
  addressLines,
  DOMAINS,
  firstRight,
  type Hosting,
  type HostingStart,
  runRows,
  SETUP,
  siteOf,
  tokenRight,
} from "./hosting"

interface WayProps {
  hosting: Hosting
  start: HostingStart | undefined
  /** The ids focus goes to (`token`, `address`, `stop`, `continue`, `retry`), from the section's. */
  idOf: (name: SetupFocus) => string
}

const HREFS = {
  create: SETUP.one.createHref,
  signUp: SETUP.one.signUpHref,
  turnOn: SETUP.one.turnOnHref,
  addDomain: SETUP.two.addDomainHref,
  buyDomain: SETUP.two.buyDomainHref,
} as const

/** Setting up in steps, the demo's (Designer spec rd-settings 4.4; hand-off 4.5 `14c`, `51`): `SetupWayView` over
 *  the sample's machine. What step 2 holds lives here, not in the step, so `Change` on step 1 keeps it; the token
 *  field opens with the scenario's token once, before any step of the machine: opened again by `Change`, it is empty
 *  (the token is never kept, spec 4.4). */
export function SetupWay({ hosting, start, idOf }: WayProps) {
  const { phase, stop, step, round, focusAt, row, site } = hosting.state
  const checking = phase === "checking"
  const failed = phase === "failed"
  const [first, setFirst] = useState(start?.first ?? "photos")
  const [domain, setDomain] = useState<string>(start?.domain ?? DOMAINS[0])
  const [wrong, setWrong] = useState(() => start?.shapes === true && !firstRight(start.first ?? ""))
  const tokenRef = useRef<HTMLInputElement | null>(null)
  return (
    <SetupWayView
      step={step}
      checking={checking}
      stop={failed || checking ? stop : undefined}
      account={SETUP.one.result}
      waiting={SETUP.stops.nozone[2]}
      first={first}
      domain={domain}
      domains={DOMAINS}
      firstWrong={wrong}
      addressRight={firstRight(first)}
      lines={addressLines(first, domain)}
      site={site}
      rows={runRows(site)}
      at={row}
      reason={failed ? `${site} ${SETUP.stops.taken[0]}` : undefined}
      hrefs={HREFS}
      tokenRef={tokenRef}
      tokenAtStart={round === 0 && focusAt === 0 ? start?.token : undefined}
      tokenChecked={start?.shapes === true}
      tokenRight={tokenRight}
      idOf={idOf}
      onCheck={() => {
        // the token is read from its field here and goes nowhere (nothing is sent in the kit)
        void tokenRef.current?.value
        hosting.checkSetup()
      }}
      onChangeAccount={hosting.changeAccount}
      onFirst={(value) => {
        setFirst(value)
        if (wrong) setWrong(!firstRight(value))
      }}
      onFirstLeave={() => {
        const value = first.trim()
        if (value !== first) setFirst(value)
        setWrong(!firstRight(value))
      }}
      onDomain={setDomain}
      onSetUp={() => {
        hosting.setUp(siteOf(first, domain))
      }}
      onChangeAddress={hosting.changeAddress}
      onRetry={hosting.retry}
      swap={hosting.swap}
    />
  )
}
