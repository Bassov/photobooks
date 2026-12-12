import { useEffect, useRef, useState } from "react"

/* The hosting key (Designer spec rd-settings 4.4; hand-off 4.3, 4.4; Studio editor/full/screens/_settings.js `HOST`,
   `WHY`, `FORMAT`, `CORS`). One machine: `none (way: "steps" | "keys") → checking → connected | failed`. Nothing is
   sent anywhere: the kit's check waits and answers. T6 brings the keys way not connected, T7 the connected page
   (Check again, Replace, Forget); the steps are T8, T9. */

/** How the key is made: set up in steps, or typed by hand. */
export type HostWay = "steps" | "keys"

/** Why a check failed (`WHY`, six). */
export const WHYS = ["key", "denied", "bucket", "cors", "offline", "timeout"] as const
export type Why = (typeof WHYS)[number]

/** The key form's fields, in their order. */
export const KEY_FIELDS = ["account", "bucket", "key", "secret", "site"] as const
export type KeyField = (typeof KEY_FIELDS)[number]

/** What the form holds in state: everything but the secret, which is read from its field (spec 4.4). */
export type KeyValues = Record<Exclude<KeyField, "secret">, string>

export type HostPhase = "none" | "checking" | "connected" | "failed"

/** Where focus goes after a step of the machine (spec 4.4 Focus): the form's account or key field, `Check again`,
 *  `Replace key…`; in steps the setup token, the address's first part, a stop's first command, `Continue`. */
export type HostFocus = "account" | "key" | "check" | "replace" | "token" | "address" | "stop" | "continue" | "retry"

/** The setup's step in hand: 1 the account, 2 the address, 3 the run. */
export type SetupStepNo = 1 | 2 | 3
/** Why the setup stopped: the token is refused (the fail block over the foot), R2 is off (step 1's stop), the
 *  account has no domain (step 2's stop), the address points somewhere else already (step 3's row 3 fails). */
export const SETUP_STOPS = ["refused", "r2off", "nozone", "taken"] as const
export type SetupStop = (typeof SETUP_STOPS)[number]

export interface HostState {
  phase: HostPhase
  way: HostWay
  /** In steps: the step in hand (default 1) and why it stopped (`failed`; kept while its `Check again` runs). */
  step: SetupStepNo
  stop?: SetupStop
  /** Step 3: the run's row in hand (0–5), the one that failed with `failed`. */
  row: number
  /** The address step 2 came to (the run's rows name it). */
  site: string
  /** Just set up in steps: the fresh connected page, and whether the setup token could not be deleted. */
  fresh?: { tokenLeft: boolean }
  /** Why the last check failed (`failed` only). */
  why?: Why
  /** The key that is kept, its values but the secret (never kept in the kit). While a key is kept and not being
   *  replaced the connected page stands: `connected`, `checking` (Check again), `failed` (the re-check). */
  kept?: KeyValues
  /** Replace key…: the form over the kept key; `Cancel` goes back to it unchanged. */
  replacing?: boolean
  /** A new form each time one opens (Replace, Cancel, Forget): the scenario's values only in round 0. */
  round: number
  /** Where focus goes after the last step, once `focusAt` changes. */
  focus?: HostFocus
  focusAt: number
}

/** A scenario's start for Hosting. */
export interface HostingStart {
  phase: HostPhase
  way: HostWay
  /** The four values typed (default: empty); with `kept`, the kept key's. */
  values?: KeyValues
  /** The secret typed (never kept: it fills the field once). */
  secret?: string
  /** Why the scenario's check failed. */
  why?: Why
  /** The shapes checked at the start, as if each field had been left (HK03). */
  shapes?: boolean
  /** A key is kept: the connected page (HK08–HK12). */
  kept?: boolean
  /** Replace key…'s form open at the start (HK11). */
  replacing?: boolean
  /** Forget key…'s question open at the start (HK12). */
  forgetting?: boolean
  /** In steps: the step in hand, why it stopped (with `phase: "failed"`), the setup token typed (never kept: it
   *  fills the field once), the address's first part and domain (HS01–HS08). `shapes` checks the token or the
   *  first part at the start. */
  step?: SetupStepNo
  stop?: SetupStop
  token?: string
  first?: string
  domain?: string
  /** Step 3: the run's row in hand at the start (with `checking`), or the one that failed (with `failed`,
   *  `stop: "taken"`) (HS09, HS10). */
  row?: number
  /** Just set up (with `kept`): the fresh connected page, with the setup token left in Cloudflare or not (HS11,
   *  HS12). */
  fresh?: boolean
  tokenLeft?: boolean
}

/** The bucket of the samples (rd-finish's). */
const BUCKET = "thailand-books"

/** Every sentence of the keys way. */
export const HOST = {
  rows: {
    account: {
      label: "Account ID",
      placeholder: "32 characters",
      hint: "In Cloudflare: R2 › Overview › Account details. The S3 endpoint’s address works too.",
    },
    bucket: { label: "Bucket", placeholder: "my-books", hint: undefined },
    key: { label: "Access key ID", placeholder: "32 characters", hint: undefined },
    secret: { label: "Secret access key", placeholder: "64 characters", hint: "Cloudflare shows it once. Polka never shows it again." },
    site: { label: "Site address", placeholder: "https://books.example.com", hint: "The custom domain connected to this bucket." },
  },
  foot: "Kept on this computer. Sent only to Cloudflare.",
  connect: "Connect",
  checking: "Checking…",
  swap: "Set up automatically instead",
  /** The hidden status line of the form (spec 4.4 ARIA). */
  said: { checking: "Checking the key", connected: "Connected", setUp: "Hosting is set up" },
  /** The connected page (hand-off 4.4 `14e`, `14f`, `50` figs 2, 4, 6; Studio `connected`, `forgetDialog`). */
  kept: {
    list: "The hosting key",
    connected: "Connected",
    checked: "Checked today at 14:02",
    /** The fresh page (hand-off 4.5 `51` fig 6): when it was set up, the note under the row, the second line
     *  only when the setup token could not be deleted. */
    setUp: "Set up a minute ago",
    isNew: "The address is new: it can take a few minutes to start working.",
    tokenLeft: "The setup token could not be deleted. Delete “Polka setup” in Cloudflare, under API Tokens.",
    failedAt: "Checked a minute ago.",
    secret: "Kept on this computer, never shown",
    checkAgain: "Check again",
    replace: "Replace key…",
    forget: "Forget key…",
    cancel: "Cancel",
    ask: "Forget the hosting key?",
    askWhy:
      "Polka deletes the key from this computer. The site you published stays online. To publish again, connect hosting again. The key still works in Cloudflare: delete it there if you no longer need it.",
    confirm: "Forget key",
  },
  help: {
    title: "How to get the keys",
    link: "Cloudflare’s page about R2 tokens",
    href: "https://developers.cloudflare.com/r2/api/tokens/",
    copy: "Copy",
    copied: "Copied",
  },
} as const

/** Every sentence of setting up in steps (hand-off 4.5 `14c`, `51`; Studio `setup`, `RUN`). */
export const SETUP = {
  list: "Set up hosting",
  change: "Change",
  checkAgain: "Check again",
  checking: "Checking…",
  one: {
    title: "Connect your Cloudflare account",
    done: "Cloudflare account",
    result: "Nora Vale’s account",
    lead: "Create a setup token in Cloudflare. The link fills in the three permissions Polka needs, and setting up deletes the token when it ends.",
    create: "Create a setup token",
    createHref: "https://dash.cloudflare.com/profile/api-tokens",
    signUp: "No Cloudflare account? Sign up",
    signUpHref: "https://dash.cloudflare.com/sign-up",
    token: "Setup token",
    placeholder: "Paste the token",
    hint: "It may edit R2 storage and API tokens, and read your domains.",
    wrong: "This does not look like a Cloudflare API token.",
    foot: "Sent to Cloudflare through Polka. Never kept.",
    next: "Continue",
    turnOn: "Turn on R2",
    turnOnHref: "https://dash.cloudflare.com/?to=/:account/r2",
    said: "Checking the token",
  },
  two: {
    title: "Choose the site address",
    done: "Site address",
    label: "Site address",
    first: "First part of the address",
    domain: "Domain",
    wrong: "Use a–z, 0–9 and hyphens, like books.",
    foot: "Nothing changes in Cloudflare until you press Set up hosting.",
    next: "Set up hosting",
    addDomain: "Add a domain",
    addDomainHref: "https://dash.cloudflare.com/?to=/:account/add-site",
    buyDomain: "Buy a domain",
    buyDomainHref: "https://dash.cloudflare.com/?to=/:account/domains/register",
    said: "Checking the account’s domains",
  },
  three: {
    title: "Set up",
    list: "Setting up",
    /** The hidden word before each row (spec 4.4 ARIA). */
    word: { done: "Done:", now: "Now:", todo: "To come:", failed: "Failed:" },
    running: "Keep this page open. It takes about a minute.",
    failed: "The steps that are done are kept. Trying again goes on from this one.",
    cancel: "Cancel",
    retry: "Try again",
    said: "Setting up hosting",
  },
  /** The link from the steps to the keys typed by hand (hand-off 4.5). */
  swap: "Already have a bucket? Enter its keys yourself",
  /** What did not happen, then what to do (a second paragraph for the domain). `taken` is the reason under the
   *  run's row 3, after the address. */
  stops: {
    refused: ["The token cannot do what setting up needs", "It is missing the permission API Tokens, edit. Create it again from the link above."],
    r2off: ["R2 is off in this account", "Turn it on in Cloudflare. It asks for a card; the free tier holds about 25 books (10 GB)."],
    nozone: [
      "This account has no active domain yet",
      "Your site needs a domain on Cloudflare. Add one you own, or buy one there. When Cloudflare shows it as Active, check again.",
      "Waiting for nameservers: mybooks.org. It can take up to 24 hours.",
    ],
    taken: ["already points somewhere else in your DNS. Choose another address, or delete that record in Cloudflare."],
  } satisfies Record<SetupStop, readonly string[]>,
} as const

/** The run's six rows (Studio `RUN`): the bucket is set in the code face. */
export interface RunRow {
  text: string
  code?: string
}
export function runRows(site: string): readonly RunRow[] {
  return [
    { text: "Create the bucket ", code: bucketOf(site) },
    { text: "Allow uploads from Polka" },
    { text: `Connect ${site}` },
    { text: "Create a key for this bucket only" },
    { text: "Test an upload" },
    { text: "Delete the setup token" },
  ]
}
/** The row that fails when the address points somewhere else (`Connect <site>`). */
export const TAKEN_ROW = 2

/** The account's domains (spec 4.4, the kit's). */
export const DOMAINS = ["example.com", "mybooks.org"] as const
/** A bucket the sample account has already (spec 4.4: the first part `books`). */
const BUCKETS_THERE = new Set(["pb-books-example-com"])

/** Designer decision (spec 4.4, kit only): a setup token is right with 40 or more of `A–Z a–z 0–9 _ -`. */
export const tokenRight = (token: string) => /^[A-Za-z0-9_-]{40,}$/.test(token.trim())
/** A first part of the address is right with `a–z 0–9 -`, or empty (the domain itself). */
export const firstRight = (first: string) => /^[a-z0-9-]*$/.test(first.trim())
/** The site's address: the first part, a full stop, the domain; the domain alone when the first part is empty. */
export const siteOf = (first: string, domain: string) => (first.trim() === "" ? domain : `${first.trim()}.${domain}`)
/** The bucket setting up makes (Studio `SETUP_BUCKET`): `pb-` and the address, its dots hyphens. */
export const bucketOf = (site: string) => `pb-${site.replace(/\./g, "-")}`
/** The lines under the address: the site, then its bucket, new or there already. */
export function addressLines(first: string, domain: string): { site: string; bucket: string; there: boolean } {
  const site = siteOf(first, domain)
  const bucket = bucketOf(site)
  return { site, bucket, there: BUCKETS_THERE.has(bucket) }
}
/** The sample's setup token (40 of the right letters) and one of the wrong shape. */
export const SAMPLE_TOKEN = "cfut_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
export const WRONG_TOKEN = "my token from cloudflare"

/** The CORS policy of the card's step 3 (the origin is the sample's; the product writes its own). */
export const CORS = `[{
  "AllowedOrigins": ["https://polka.example"],
  "AllowedMethods": ["GET", "HEAD", "PUT", "DELETE"],
  "AllowedHeaders": ["*"],
  "ExposeHeaders": ["ETag"],
  "MaxAgeSeconds": 3600
}]`

/** A reason: what did not happen, what is said in the form, what is said about a kept key. */
export const WHY: Record<Why, readonly [string, string, string]> = {
  key: [
    "Cloudflare does not recognise the key",
    "Check the access key ID and the secret.",
    "It may have been deleted or replaced. Replace the key to publish again.",
  ],
  denied: [
    `The key cannot write to “${BUCKET}”`,
    "Give it Object Read and Write on this bucket.",
    "Give it Object Read and Write on this bucket.",
  ],
  bucket: [
    `There is no bucket “${BUCKET}” in this account`,
    "Check the account ID and the bucket’s name.",
    "It may have been deleted. Replace the key, or set hosting up again.",
  ],
  cors: [
    "Cloudflare blocked the upload from this page",
    "Add the CORS policy of step 3, then connect again.",
    "Check the CORS policy of the bucket.",
  ],
  offline: ["This computer is offline", "Connect to the internet and try again.", "Connect to the internet and check again."],
  timeout: ["Cloudflare did not answer in 15 seconds", "Try again.", "Check again."],
}

/** The messages of a value of the wrong shape (`FORMAT`). */
export const FORMAT = {
  account: "The account ID is 32 characters, 0–9 and a–f.",
  bucket: "A bucket’s name is 3 to 63 characters: a–z, 0–9 and hyphens.",
  key: "The access key ID is 32 characters, 0–9 and a–f.",
  secret: "The secret is 64 characters, 0–9 and a–f.",
  site: "Use the domain alone, without a path.",
  r2dev: "Use the custom domain. The r2.dev address is for testing only.",
} as const

/** Designer decision (spec 4.4): `key` and `denied` outline the two key fields, `bucket` the account and the
 *  bucket; `cors` marks step 3 of the card; `offline` and `timeout` outline nothing. */
export function outlinedBy(why: Why): readonly KeyField[] {
  if (why === "key" || why === "denied") return ["key", "secret"]
  if (why === "bucket") return ["account", "bucket"]
  return []
}

/** The card's step a reason points at (3: the CORS policy), or 0. */
export const markedBy = (why: Why | undefined): number => (why === "cors" ? 3 : 0)

const HEX32 = /^[0-9a-f]{32}$/
const ENDPOINT = /^(?:https?:\/\/)?([0-9a-f]{32})\.r2\.cloudflarestorage\.com\/?$/
const BUCKET_NAME = /^[a-z0-9-]{3,63}$/
const DOMAIN = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/

/** What a field's value becomes when it is left: the ID of an endpoint's address, `https://` before a domain,
 *  spaces at the ends gone. A value of the wrong shape stays as typed. */
export function normalise(field: Exclude<KeyField, "secret">, value: string): string {
  const v = value.trim()
  if (field === "account") return ENDPOINT.exec(v.toLowerCase())?.[1] ?? v
  if (field === "site" && shapeOf("site", v) === null) return `https://${hostOf(v)}`
  return v
}

/** The address without its scheme and one trailing slash. */
const hostOf = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "")

/** What is wrong with a value's shape, or `null` when it is right (an empty field is not wrong: it is not done). */
export function shapeOf(field: KeyField, value: string): string | null {
  const v = value.trim()
  if (v === "") return null
  switch (field) {
    case "account":
      return HEX32.test(v) || ENDPOINT.test(v.toLowerCase()) ? null : FORMAT.account
    case "bucket":
      return BUCKET_NAME.test(v) ? null : FORMAT.bucket
    case "key":
      return HEX32.test(v) ? null : FORMAT.key
    case "secret":
      return /^[0-9a-f]{64}$/.test(v) ? null : FORMAT.secret
    case "site": {
      const host = hostOf(v)
      if (host.includes("/") || !DOMAIN.test(host)) return FORMAT.site
      return host.endsWith(".r2.dev") ? FORMAT.r2dev : null
    }
  }
}

/** A value of the right shape, typed. */
export const isRight = (field: KeyField, value: string) => value.trim() !== "" && shapeOf(field, value) === null

/** `Connect` is on with five right values (spec 4.2: the buttons follow the shapes on every change). */
export const allRight = (values: KeyValues, secretRight: boolean) =>
  secretRight && (["account", "bucket", "key", "site"] as const).every((f) => isRight(f, values[f]))

export const EMPTY_KEYS: KeyValues = { account: "", bucket: "", key: "", site: "" }
/** The sample's values (Studio `HOST`, the old kit's fakes). */
export const SAMPLE_KEYS: KeyValues = {
  account: "0f3a9c51e2b74d0a8c66f1e9d3b241c2",
  bucket: BUCKET,
  key: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  site: "https://photos.example.com",
}
/** The kept key of the connected page: its access key ID ends `…9f2c` (Studio `HOST.tail`). */
export const KEPT_KEYS: KeyValues = { ...SAMPLE_KEYS, key: "aaaaaaaaaaaaaaaaaaaaaaaaaaaa9f2c" }
export const SAMPLE_SECRET = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
/** `50` fig 5: three values of the wrong shape. */
export const WRONG_KEYS: KeyValues = {
  account: "0f3a9c51e2b74d0a8c66f1e9d3b",
  bucket: "Thailand_Books",
  key: SAMPLE_KEYS.key,
  site: "https://pub-41c2a0.r2.dev",
}

/** A check takes this long (spec 4.4, the kit's clock). */
export const CHECK_MS = 1500
/** A scenario named for a moment stands this long, then runs on. */
export const MOMENT_MS = 3000
/** Each of the run's six rows takes this long (spec 4.4). */
export const RUN_MS = 1200
const RUN_ROWS = 6

declare global {
  interface Window {
    /** The kit's stand-in for Cloudflare's answer to the next check, set by the checks (e2e) to try a reason
     *  no scenario opens on. Read once, then cleared. */
    pkHostingAnswer?: Why
    /** The same for the setup's next check in steps (`Continue`, a stop's `Check again`): where it stops. */
    pkSetupAnswer?: SetupStop
  }
}

/** The answer of the setup's check: the stop the checks asked for, else right. */
function setupAnswer(): SetupStop | undefined {
  const stop = window.pkSetupAnswer
  window.pkSetupAnswer = undefined
  return stop
}

/** The answer of the kit's check: the reason the checks asked for, else right. */
function answer(): Why | undefined {
  const why = window.pkHostingAnswer
  window.pkHostingAnswer = undefined
  return why
}

/** Whether the connected page stands: a key is kept and not being replaced. */
export const showsKept = (s: HostState): s is HostState & { kept: KeyValues } =>
  s.kept !== undefined && s.replacing !== true

/** The values the form opens with: the kept key's account, bucket and address over Replace (the two key fields
 *  empty), the scenario's in the first round, else empty. */
export function formValues(s: HostState, start: HostingStart | undefined): KeyValues {
  if (s.replacing && s.kept) return { ...s.kept, key: "" }
  return s.round === 0 ? (start?.values ?? EMPTY_KEYS) : EMPTY_KEYS
}

/** The key a finished setup keeps: its bucket and address from step 2, its access key ID ending `…7d1e` (Studio
 *  `connected({ state: "new" })`). */
export const freshKeys = (site: string): KeyValues => ({
  ...SAMPLE_KEYS,
  bucket: bucketOf(site),
  key: "aaaaaaaaaaaaaaaaaaaaaaaaaaaa7d1e",
  site: `https://${site}`,
})

/** A scenario that opens on step 2 at rest (HS06, `51` fig 1): the address's first part is being typed, as when
 *  step 1's check opens it. A wrong one (HS07) was left, so nothing is in hand there. */
const firstTyped = (start: HostingStart | undefined) =>
  start?.way === "steps" && start.step === 2 && (start.phase ?? "none") === "none" && start.shapes !== true

function startState(start: HostingStart | undefined): HostState {
  const site = siteOf(start?.first ?? "photos", start?.domain ?? DOMAINS[0])
  const fresh = start?.kept === true && start.fresh === true
  const kept = start?.kept ? (start.values ?? (fresh ? freshKeys(site) : KEPT_KEYS)) : undefined
  return {
    phase: start?.phase ?? "none",
    way: start?.way ?? "keys",
    step: start?.step ?? 1,
    row: start?.row ?? 0,
    site,
    fresh: fresh ? { tokenLeft: start.tokenLeft === true } : undefined,
    stop: start?.stop,
    why: start?.why,
    kept,
    replacing: kept ? start?.replacing : undefined,
    round: 0,
    focus: kept && start?.replacing ? "key" : firstTyped(start) ? "address" : undefined,
    focusAt: 0,
  }
}

/** The machine (spec 4.4): `none → checking → connected | failed`; `connected → checking → connected | failed`;
 *  `connected → replace → checking`; `Forget key` → `none` in the way the key was made. A scenario named for a
 *  moment (`checking`) stands 3 s, then runs on; one named for a failure has failed once, so the next check
 *  succeeds. */
export function useHosting(start: HostingStart | undefined) {
  const [state, setState] = useState<HostState>(() => startState(start))
  const timer = useRef(0)
  /** A check: of the form's `values` (they are kept when it succeeds), or of the kept key. */
  const run = (ms: number, values?: KeyValues) => {
    window.clearTimeout(timer.current)
    setState((s) => ({ ...s, phase: "checking", why: undefined }))
    timer.current = window.setTimeout(() => {
      const why = answer()
      setState((s) => {
        const onPage = showsKept(s)
        if (why) return { ...s, phase: "failed", why, ...(onPage ? { focus: "replace", focusAt: s.focusAt + 1 } : {}) }
        return {
          ...s,
          phase: "connected",
          why: undefined,
          kept: values ?? s.kept,
          // a key typed over the fresh one is not new any more; Check again keeps the notes
          fresh: values ? undefined : s.fresh,
          replacing: undefined,
          focus: "check",
          focusAt: s.focusAt + 1,
        }
      })
    }, ms)
  }
  /** The setup's check in steps (`Continue` on step 1, a stop's `Check again`): right opens step 2 (focus on the
   *  address's first part); a stop stands in its step, focus on its first command, or on `Continue` for a refused
   *  token. A stop stays shown while its `Check again` runs; a refused token's fail block goes. */
  const runSetup = (ms: number) => {
    window.clearTimeout(timer.current)
    setState((s) => ({ ...s, phase: "checking", stop: s.stop === "refused" ? undefined : s.stop }))
    timer.current = window.setTimeout(() => {
      const stop = setupAnswer()
      setState((s) => {
        if (stop)
          return {
            ...s,
            phase: "failed",
            stop,
            step: stop === "nozone" ? 2 : 1,
            focus: stop === "refused" ? "continue" : "stop",
            focusAt: s.focusAt + 1,
          }
        return { ...s, phase: "none", stop: undefined, step: 2, focus: "address", focusAt: s.focusAt + 1 }
      })
    }, ms)
  }
  /** Step 3, the run (hand-off 4.5 `51` figs 3, 5): from row `from`, each row `RUN_MS` (the first `ms`). The row
   *  `Connect <site>` fails when the checks asked for `taken`; after the last row the key is kept and the fresh
   *  connected page stands, focus on `Check again`. */
  const runRows = (from: number, ms: number) => {
    window.clearTimeout(timer.current)
    let row = from
    setState((s) => ({ ...s, phase: "checking", step: 3, row, stop: undefined }))
    const tick = () => {
      if (row === TAKEN_ROW && setupAnswer() === "taken") {
        setState((s) => ({ ...s, phase: "failed", stop: "taken", row: TAKEN_ROW, focus: "retry", focusAt: s.focusAt + 1 }))
        return
      }
      row += 1
      if (row < RUN_ROWS) {
        const at = row
        setState((s) => ({ ...s, row: at }))
        timer.current = window.setTimeout(tick, RUN_MS)
        return
      }
      setState((s) => ({
        ...s,
        phase: "connected",
        stop: undefined,
        kept: freshKeys(s.site),
        fresh: { tokenLeft: false },
        focus: "check",
        focusAt: s.focusAt + 1,
      }))
    }
    timer.current = window.setTimeout(tick, ms)
  }
  const opensChecking = start?.phase === "checking"
  useEffect(() => {
    if (opensChecking && start?.way === "steps" && start.step === 3) runRows(start.row ?? 0, MOMENT_MS)
    else if (opensChecking && start?.way === "steps") runSetup(MOMENT_MS)
    else if (opensChecking) run(MOMENT_MS, start?.kept ? undefined : start?.values)
    return () => {
      window.clearTimeout(timer.current)
    }
    // the scenario's moment runs once, at the start
  }, [])
  const step = (next: (s: HostState) => Partial<HostState>) => {
    setState((s) => ({ ...s, ...next(s) }))
  }
  return {
    state,
    /** `Connect`: the check of the form's values starts; the kit answers after `CHECK_MS`. */
    check: (values: KeyValues) => {
      run(CHECK_MS, values)
    },
    /** `Check again`: the kept key is checked. */
    checkAgain: () => {
      run(CHECK_MS)
    },
    /** `Replace key…`: the form over the kept key, the caret in `Access key ID`. */
    replace: () => {
      step((s) => ({ phase: "connected", why: undefined, replacing: true, round: s.round + 1, focus: "key", focusAt: s.focusAt + 1 }))
    },
    /** `Cancel` on Replace's form: the kept key, unchanged. */
    cancel: () => {
      window.clearTimeout(timer.current)
      step((s) => ({ phase: "connected", why: undefined, replacing: undefined, round: s.round + 1, focus: "check", focusAt: s.focusAt + 1 }))
    },
    /** In steps, `Continue` and a stop's `Check again`: the setup's check; the kit answers after `CHECK_MS`. */
    checkSetup: () => {
      runSetup(CHECK_MS)
    },
    /** `Change` on step 1 that is done: step 1 opens again, its token field empty; what step 2 holds stays. */
    changeAccount: () => {
      window.clearTimeout(timer.current)
      step((s) => ({ phase: "none", stop: undefined, step: 1, focus: "token", focusAt: s.focusAt + 1 }))
    },
    /** `Set up hosting` on step 2: the run starts at its first row, for the address typed. */
    setUp: (site: string) => {
      setState((s) => ({ ...s, site }))
      runRows(0, RUN_MS)
    },
    /** `Try again` on a failed run: it goes on from the row that failed. */
    retry: () => {
      runRows(state.row, RUN_MS)
    },
    /** `Cancel` on a failed run, and step 2's `Change` then: step 2 opens with what was typed. */
    changeAddress: () => {
      window.clearTimeout(timer.current)
      step((s) => ({ phase: "none", stop: undefined, step: 2, row: 0, focus: "address", focusAt: s.focusAt + 1 }))
    },
    /** The link to the other way (`Set up automatically instead`, `Already have a bucket? Enter its keys
     *  yourself`): it opens at its start, focus on its first field. */
    swap: () => {
      window.clearTimeout(timer.current)
      step((s) => {
        const way: HostWay = s.way === "keys" ? "steps" : "keys"
        return {
          way,
          phase: "none",
          step: 1,
          row: 0,
          stop: undefined,
          why: undefined,
          round: s.round + 1,
          focus: way === "steps" ? "token" : "account",
          focusAt: s.focusAt + 1,
        }
      })
    },
    /** `Forget key`: not connected, in the way the key was made; focus on the first field shown. */
    forget: () => {
      window.clearTimeout(timer.current)
      step((s) => ({
        phase: "none",
        why: undefined,
        kept: undefined,
        replacing: undefined,
        fresh: undefined,
        step: 1,
        row: 0,
        round: s.round + 1,
        focus: s.way === "steps" ? "token" : "account",
        focusAt: s.focusAt + 1,
      }))
    },
  }
}

export type Hosting = ReturnType<typeof useHosting>
