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
 *  `Replace key…`. */
export type HostFocus = "account" | "key" | "check" | "replace"

export interface HostState {
  phase: HostPhase
  way: HostWay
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
}

/** The bucket of the samples (rd-finish's). */
const BUCKET = "oahu-books"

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
  said: { checking: "Checking the key", connected: "Connected" },
  /** The connected page (hand-off 4.4 `14e`, `14f`, `50` figs 2, 4, 6; Studio `connected`, `forgetDialog`). */
  kept: {
    list: "The hosting key",
    connected: "Connected",
    checked: "Checked today at 14:02",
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
  bucket: "Oahu_Books",
  key: SAMPLE_KEYS.key,
  site: "https://pub-41c2a0.r2.dev",
}

/** A check takes this long (spec 4.4, the kit's clock). */
export const CHECK_MS = 1500
/** A scenario named for a moment stands this long, then runs on. */
export const MOMENT_MS = 3000

declare global {
  interface Window {
    /** The kit's stand-in for Cloudflare's answer to the next check, set by the checks (e2e) to try a reason
     *  no scenario opens on. Read once, then cleared. */
    pkHostingAnswer?: Why
  }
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

function startState(start: HostingStart | undefined): HostState {
  const kept = start?.kept ? (start.values ?? KEPT_KEYS) : undefined
  return {
    phase: start?.phase ?? "none",
    way: start?.way ?? "keys",
    why: start?.why,
    kept,
    replacing: kept ? start?.replacing : undefined,
    round: 0,
    focus: kept && start?.replacing ? "key" : undefined,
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
          replacing: undefined,
          focus: "check",
          focusAt: s.focusAt + 1,
        }
      })
    }, ms)
  }
  const opensChecking = start?.phase === "checking"
  useEffect(() => {
    if (opensChecking) run(MOMENT_MS, start?.kept ? undefined : start?.values)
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
    /** `Forget key`: not connected, in the way the key was made; focus on the first field shown. */
    forget: () => {
      window.clearTimeout(timer.current)
      step((s) => ({ phase: "none", why: undefined, kept: undefined, replacing: undefined, round: s.round + 1, focus: "account", focusAt: s.focusAt + 1 }))
    },
  }
}

export type Hosting = ReturnType<typeof useHosting>
