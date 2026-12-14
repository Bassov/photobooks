/* The product's sentences for codes the kit has no word for (rd-prod-w7 P45a), copied word for word from the old
   hosting screens and the modules they print from. The old files keep their own copies; `hostingWords.test.ts`
   proves each one against its source. */

/** `CheckCode` `other` (`r2Errors`), and the old form's fallback when the check itself throws. */
export const CHECK_WORDS = {
  other: 'Something went wrong. Try again.',
  otherAnswer: (answer: string) =>
    `Cloudflare answered ${answer}. Check the values and try again.`,
  notStored: "Polka couldn't store the token on this computer. Try again.",
} as const

/** The form's codes with no kit `FORMAT` sentence (`hostingForm.ts` `HOSTING_MESSAGES`). */
export const FORM_WORDS = {
  jurisdiction:
    "Buckets with a jurisdiction (EU, FedRAMP) aren't supported yet.",
  http: 'Use https://.',
  siteAddress: 'Enter a web address, like https://books.example.com.',
} as const

/** `discover`'s failures (`provision.ts`), plus Cloudflare's transport ones (`r2Errors` through `cfApi`). */
export const DISCOVER_WORDS = {
  'token-rejected':
    "Cloudflare doesn't accept this token. Copy it again, or create a new one from the link.",
  'missing-permission': (permission: string) =>
    `This token is missing ${permission}. Create it again from the link above.`,
  'no-account':
    'This token has no account. Create it again from the link above.',
  timeout: (seconds: string) =>
    `Cloudflare didn't answer in ${seconds} seconds. Try again.`,
  offline: "You're offline. Connect to the internet and try again.",
} as const

/** `runSetup`'s six codes (`provision.ts`); `other` is `CHECK_WORDS.other`. */
export const SETUP_WORDS = {
  'bucket-taken': (bucket: string) =>
    `The bucket name ${bucket} is taken. Choose another address.`,
  'zone-inactive': (zone: string) =>
    `${zone} isn't active in Cloudflare yet. Try again when it is.`,
  'dns-conflict': (host: string) =>
    `${host} already points somewhere else in your DNS. Choose another address, or delete that record in Cloudflare.`,
  'cant-create-token':
    "This token can't create API tokens. Create it again from the link in step 1.",
  'cors-pending':
    "Cloudflare hasn't applied the upload rule yet. Try again in a minute.",
  storage: "Couldn't keep the key on this computer. Try again.",
} as const

export type SetupWordCode = keyof typeof SETUP_WORDS

/** The sentence `runSetup` prints for `code` on a plan for `host` / `bucket` / `zone`. */
export function setupWords(
  code: SetupWordCode,
  plan: { host: string; bucket: string; zone: { name: string } },
): string {
  switch (code) {
    case 'bucket-taken':
      return SETUP_WORDS[code](plan.bucket)
    case 'zone-inactive':
      return SETUP_WORDS[code](plan.zone.name)
    case 'dns-conflict':
      return SETUP_WORDS[code](plan.host)
    default:
      return SETUP_WORDS[code]
  }
}
