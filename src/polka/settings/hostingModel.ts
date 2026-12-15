import {
  HOSTING_MESSAGES,
  hostingFieldError,
  normaliseSiteAddress,
  setHostingField,
  validateHostingForm,
  type HostingField,
  type HostingInput,
} from '../../editor/hostingForm'
import { freshAddress } from '../../editor/hostingSetupModel'
import { CHECK_WORDS, FORM_WORDS } from '../../editor/hosting/hostingWords'
import { formatLibraryEditedLabel } from '../../editor/libraryEditedLabel'
import { hostingCheckedWhen } from '../../editor/settingsScreenModel'
import type { CheckCode, HostingSummary } from '../../publish/credentials'
import {
  FORMAT,
  KEY_FIELDS,
  type KeyField,
  type KeyValues,
  type Why,
  WHYS,
  why,
} from '../kitSettings'

/* Settings › Hosting, the keys way (Designer Spec rd-prod-w7 §7 P45b): the keys machine's state and the product's
   rules as the kit's `KeysWayView`, `KeptKey` and `HelpCard` props. The secret never passes through here but as
   `toInput`'s argument at the press. */

/** The kit's field names → the product's (`HostingInput`). */
export const FIELD_OF: Readonly<Record<KeyField, HostingField>> = {
  account: 'accountId',
  bucket: 'bucket',
  key: 'accessKeyId',
  secret: 'secretAccessKey',
  site: 'publicBaseUrl',
}

const FIELD_FROM = Object.fromEntries(
  KEY_FIELDS.map((field) => [FIELD_OF[field], field]),
) as Readonly<Record<HostingField, KeyField>>

/** The setup token's name in Cloudflare, as `setupTemplateUrl` names it (the fresh page says it when the token was
 *  left). */
export const TOKEN_NAME = 'Polka setup'

export const EMPTY_KEYS: KeyValues = {
  account: '',
  bucket: '',
  key: '',
  site: '',
}

/** The product's sentence for a wrong shape → the kit's `FORMAT` where it has one, else the product's own. */
const WORDS = new Map<string, string>([
  [HOSTING_MESSAGES.accountId, FORMAT.account],
  [HOSTING_MESSAGES.bucket, FORMAT.bucket],
  [HOSTING_MESSAGES.accessKeyId, FORMAT.key],
  [HOSTING_MESSAGES.secretAccessKey, FORMAT.secret],
  [HOSTING_MESSAGES.path, FORMAT.site],
  [HOSTING_MESSAGES.r2dev, FORMAT.r2dev],
  [HOSTING_MESSAGES.jurisdiction, FORM_WORDS.jurisdiction],
  [HOSTING_MESSAGES.http, FORM_WORDS.http],
  [HOSTING_MESSAGES.siteAddress, FORM_WORDS.siteAddress],
])

/** A field's sentence of the wrong shape as it stands (none when empty or right). */
export function shapeWords(field: KeyField, value: string): string | undefined {
  const message = hostingFieldError(FIELD_OF[field], value)
  return message === undefined ? undefined : (WORDS.get(message) ?? message)
}

/** `messages` with `field`'s sentence set, or gone when it has none. */
export function withMessage(
  messages: Partial<Record<KeyField, string>>,
  field: KeyField,
  said: string | undefined,
): Partial<Record<KeyField, string>> {
  const rest = Object.fromEntries(
    Object.entries(messages).filter(([name]) => name !== field),
  )
  return said === undefined ? rest : { ...rest, [field]: said }
}

/** The product's messages of a refused `connect` (`Required` for an empty field is not drawn: `Connect` was off). */
export function messagesOf(
  errors: Partial<Record<HostingField, string>>,
): Partial<Record<KeyField, string>> {
  const out: Partial<Record<KeyField, string>> = {}
  for (const [field, message] of Object.entries(errors)) {
    const words = WORDS.get(message)
    if (words !== undefined) out[FIELD_FROM[field as HostingField]] = words
  }
  return out
}

/** The four values tidied as a field is left: the account (an endpoint's bucket fills an empty Bucket), the
 *  address by `normaliseSiteAddress`, the rest trimmed. */
export function tidied(values: KeyValues, field: KeyField): KeyValues {
  if (field === 'secret') return values
  if (field === 'site') {
    return { ...values, site: normaliseSiteAddress(values.site) }
  }
  const input = setHostingField(
    toInput(values, ''),
    FIELD_OF[field],
    values[field],
  )
  return {
    account: input.accountId,
    bucket: input.bucket,
    key: input.accessKeyId,
    site: values.site,
  }
}

/** What `connect` takes: the four values and the secret read from its field at the press. */
export function toInput(values: KeyValues, secret: string): HostingInput {
  return {
    accountId: values.account,
    bucket: values.bucket,
    accessKeyId: values.key,
    secretAccessKey: secret,
    publicBaseUrl: values.site,
  }
}

/** A stand-in of the secret's right shape: the secret's own is only known as `secretRight`. */
const RIGHT_SECRET = '0'.repeat(64)

/** `Connect` on: the four values and the secret of the right shape (`validateHostingForm`). */
export function isReady(values: KeyValues, secretRight: boolean): boolean {
  return secretRight && validateHostingForm(toInput(values, RIGHT_SECRET)).ok
}

/** The secret's shape is right (only this reaches state). */
export const secretIsRight = (value: string): boolean =>
  value.trim() !== '' &&
  hostingFieldError('secretAccessKey', value) === undefined

/** A check's code as the kit's reason, if the kit has one (`other` has none). */
export function whyOf(code: CheckCode | undefined): Why | undefined {
  return WHYS.find((w) => w === code)
}

/** `key` and `denied` outline the two key fields, `bucket` the account and the bucket; the rest nothing. */
export function outlinedBy(code: CheckCode | undefined): readonly KeyField[] {
  if (code === 'key' || code === 'denied') return ['key', 'secret']
  if (code === 'bucket') return ['account', 'bucket']
  return []
}

/** The help card's step a failed check points at: 3 (the CORS policy) for `cors`, else none. */
export const markedBy = (code: CheckCode | undefined): number =>
  code === 'cors' ? 3 : 0

/** A failed check's block over the form's foot: the kit's reason with the bucket typed, else the product's
 *  sentence. */
export function failedBlock(
  code: CheckCode | undefined,
  message: string | undefined,
  bucket: string,
): { head: string; reason: string } {
  const reason = whyOf(code)
  if (reason !== undefined) {
    const [head, said] = why(bucket)[reason]
    return { head, reason: said }
  }
  return { head: message ?? CHECK_WORDS.other, reason: '' }
}

/** The values the form opens with: over Replace, the kept account, bucket and address, the key empty. */
export function formValues(
  summary: HostingSummary | null,
  replacing: boolean,
): KeyValues {
  if (!replacing || summary === null) return EMPTY_KEYS
  return {
    account: summary.accountId,
    bucket: summary.bucket,
    key: '',
    site: summary.publicBaseUrl,
  }
}

export interface KeptView {
  /** The key's tail stands as `key` (the kit's row prints its last four). */
  kept: KeyValues
  bucket: string
  checked: string
  fresh?: { tokenLeft: boolean }
}

/** The kept key's page: its rows, when it was checked (`today at 14:02`) or, set up under `FRESH_MS` ago, its age
 *  (`3 minutes ago`) with the note that the address is new. */
export function keptView(summary: HostingSummary, now: Date): KeptView {
  const nowMs = now.getTime()
  const kept = {
    account: summary.accountId,
    bucket: summary.bucket,
    key: summary.accessKeyTail,
    site: summary.publicBaseUrl,
  }
  const setUp = summary.origin === 'setup' ? summary.provisionedAtMs : undefined
  // setup's own check stands until a Check again stores a status (`checkedLine`)
  if (
    setUp !== undefined &&
    summary.status === null &&
    freshAddress(setUp, nowMs)
  ) {
    return {
      kept,
      bucket: summary.bucket,
      checked: formatLibraryEditedLabel(setUp, nowMs),
      fresh: { tokenLeft: summary.setupTokenLeft === true },
    }
  }
  const at = summary.status?.checkedAtMs ?? setUp
  return {
    kept,
    bucket: summary.bucket,
    checked: at === undefined ? '' : hostingCheckedWhen(at, now),
  }
}
