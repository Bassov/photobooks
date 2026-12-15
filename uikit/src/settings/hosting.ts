/* The hosting key's types and words (Designer spec rd-settings 4.4; hand-off 4.3, 4.4, 4.5; Studio
   editor/full/screens/_settings.js `HOST`, `WHY`, `FORMAT`, `CORS`, `setup`, `RUN`). Nothing of the sample: what
   names a bucket, an address, an origin, a time or an account is a function of it. The demo's sample and its machine
   live in `demo/hosting.ts`. */

/** Why a check failed (`WHY`, six). */
export const WHYS = ["key", "denied", "bucket", "cors", "offline", "timeout"] as const
export type Why = (typeof WHYS)[number]

/** The key form's fields, in their order. */
export const KEY_FIELDS = ["account", "bucket", "key", "secret", "site"] as const
export type KeyField = (typeof KEY_FIELDS)[number]

/** What the form holds in state: everything but the secret, which is read from its field (spec 4.4). */
export type KeyValues = Record<Exclude<KeyField, "secret">, string>

export type HostPhase = "none" | "checking" | "connected" | "failed"

/** Why the setup stopped: the token is refused (the fail block over the foot), R2 is off (step 1's stop), the
 *  account has no domain (step 2's stop), the address points somewhere else already (step 3's row 3 fails). */
export const SETUP_STOPS = ["refused", "r2off", "nozone", "taken"] as const
export type SetupStop = (typeof SETUP_STOPS)[number]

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
  /** The connected page (hand-off 4.4 `14e`, `14f`, `50` figs 2, 4, 6; Studio `connected`, `forgetDialog`). When it
   *  was checked or set up, and the setup token's name, are `checkedWords`, `setUpWords`, `failedAt`,
   *  `tokenLeftWords`. */
  kept: {
    list: "The hosting key",
    connected: "Connected",
    /** The fresh page's note under the row (hand-off 4.5 `51` fig 6). */
    isNew: "The address is new: it can take a few minutes to start working.",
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

/** The connected page's facts: when the kept key was last checked (`today at 14:02`). */
export const checkedWords = (when: string) => `Checked ${when}`
/** The fresh page's facts: when hosting was set up (`a minute ago`). */
export const setUpWords = (when: string) => `Set up ${when}`
/** After a failed re-check's reason: when it was checked. */
export const failedAt = (when: string) => `Checked ${when}.`
/** The fresh page's second line when the setup token could not be deleted: the token's name in Cloudflare. */
export const tokenLeftWords = (tokenName: string) =>
  `The setup token could not be deleted. Delete “${tokenName}” in Cloudflare, under API Tokens.`

/** Every sentence of setting up in steps (hand-off 4.5 `14c`, `51`; Studio `setup`, `RUN`). Step 1's result is
 *  `accountWords(name)`; step 2's stop for a domain still waiting is `waitingWords(domain)`. */
export const SETUP = {
  list: "Set up hosting",
  change: "Change",
  checkAgain: "Check again",
  checking: "Checking…",
  one: {
    title: "Connect your Cloudflare account",
    done: "Cloudflare account",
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
    ],
    taken: ["already points somewhere else in your DNS. Choose another address, or delete that record in Cloudflare."],
  } satisfies Record<SetupStop, readonly string[]>,
} as const

/** Step 1's result once it is done: the account's name. */
export const accountWords = (name: string) => `${name}’s account`
/** Step 2's stop, its third paragraph: a domain on the account still waiting for its nameservers. */
export const waitingWords = (domain: string) => `Waiting for nameservers: ${domain}. It can take up to 24 hours.`

/** The run's six rows (Studio `RUN`): the bucket is set in the code face. */
export interface RunRow {
  text: string
  code?: string
}
export function runRows(site: string, bucket: string): readonly RunRow[] {
  return [
    { text: "Create the bucket ", code: bucket },
    { text: "Allow uploads from Polka" },
    { text: `Connect ${site}` },
    { text: "Create a key for this bucket only" },
    { text: "Test an upload" },
    { text: "Delete the setup token" },
  ]
}

/** The CORS policy of the help card's step 3: uploads from `origin`. */
export const corsOf = (origin: string) => `[{
  "AllowedOrigins": [${JSON.stringify(origin)}],
  "AllowedMethods": ["GET", "HEAD", "PUT", "DELETE"],
  "AllowedHeaders": ["*"],
  "ExposeHeaders": ["ETag"],
  "MaxAgeSeconds": 3600
}]`

/** A reason: what did not happen, what is said in the form, what is said about a kept key. Two name the bucket. */
export function why(bucket: string): Record<Why, readonly [string, string, string]> {
  return {
    key: [
      "Cloudflare does not recognise the key",
      "Check the access key ID and the secret.",
      "It may have been deleted or replaced. Replace the key to publish again.",
    ],
    denied: [
      `The key cannot write to “${bucket}”`,
      "Give it Object Read and Write on this bucket.",
      "Give it Object Read and Write on this bucket.",
    ],
    bucket: [
      `There is no bucket “${bucket}” in this account`,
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
