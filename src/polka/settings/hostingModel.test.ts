import { describe, expect, it } from 'vitest'
import { HOSTING_MESSAGES } from '../../editor/hostingForm'
import { CHECK_WORDS, FORM_WORDS } from '../../editor/hosting/hostingWords'
import type { HostingSummary } from '../../publish/credentials'
import { setupTemplateUrl } from '../../publish/provision'
import { FORMAT, why } from '../kitSettings'
import {
  EMPTY_KEYS,
  failedBlock,
  FIELD_OF,
  formValues,
  isReady,
  keptView,
  markedBy,
  messagesOf,
  outlinedBy,
  secretIsRight,
  shapeWords,
  tidied,
  toInput,
  TOKEN_NAME,
  whyOf,
  withMessage,
} from './hostingModel'

const ACCOUNT = '0f3a9c51e2b74d0a8c66f1e9d3b241c2'
const RIGHT = {
  account: ACCOUNT,
  bucket: 'thailand-books',
  key: 'a'.repeat(32),
  site: 'https://photos.example.com',
}

const summary = (patch: Partial<HostingSummary> = {}): HostingSummary => ({
  accountId: ACCOUNT,
  bucket: 'thailand-books',
  accessKeyTail: '9f2c',
  publicBaseUrl: 'https://photos.example.com',
  status: null,
  ...patch,
})

describe('hostingModel', () => {
  it('maps the kit’s five fields onto the product’s, the secret only as the argument', () => {
    expect(Object.values(FIELD_OF)).toEqual([
      'accountId',
      'bucket',
      'accessKeyId',
      'secretAccessKey',
      'publicBaseUrl',
    ])
    expect(toInput(RIGHT, 's')).toEqual({
      accountId: ACCOUNT,
      bucket: 'thailand-books',
      accessKeyId: 'a'.repeat(32),
      secretAccessKey: 's',
      publicBaseUrl: 'https://photos.example.com',
    })
  })

  it('says the kit’s FORMAT sentence where it has one, else the product’s own', () => {
    expect(shapeWords('account', '0f3a')).toBe(FORMAT.account)
    expect(shapeWords('bucket', 'Thailand_Books')).toBe(FORMAT.bucket)
    expect(shapeWords('key', 'xyz')).toBe(FORMAT.key)
    expect(shapeWords('secret', 'xyz')).toBe(FORMAT.secret)
    expect(shapeWords('site', 'https://books.example.com/a')).toBe(FORMAT.site)
    expect(shapeWords('site', 'https://pub-1.r2.dev')).toBe(FORMAT.r2dev)
    expect(shapeWords('site', 'http://books.example.com')).toBe(FORM_WORDS.http)
    expect(shapeWords('site', 'https://a b')).toBe(FORM_WORDS.siteAddress)
    expect(
      shapeWords('account', `https://${ACCOUNT}.eu.r2.cloudflarestorage.com`),
    ).toBe(FORM_WORDS.jurisdiction)
    expect(shapeWords('account', ACCOUNT)).toBeUndefined()
    expect(shapeWords('bucket', '')).toBeUndefined()
  })

  it('turns a refused connect’s messages into the kit’s, dropping Required', () => {
    expect(
      messagesOf({
        accountId: HOSTING_MESSAGES.accountId,
        publicBaseUrl: HOSTING_MESSAGES.http,
        bucket: 'Required',
      }),
    ).toEqual({ account: FORMAT.account, site: FORM_WORDS.http })
  })

  it('sets or drops a field’s sentence', () => {
    const one = withMessage({}, 'bucket', 'wrong')
    expect(one).toEqual({ bucket: 'wrong' })
    expect(withMessage(one, 'bucket', undefined)).toEqual({})
    expect(withMessage(one, 'key', undefined)).toEqual({ bucket: 'wrong' })
  })

  it('tidies a field as it is left: the address, the account (an endpoint fills an empty bucket), the rest trimmed', () => {
    expect(
      tidied({ ...RIGHT, site: ' Photos.Example.com ' }, 'site').site,
    ).toBe('https://photos.example.com')
    expect(
      tidied(
        {
          ...EMPTY_KEYS,
          account: `https://${ACCOUNT}.r2.cloudflarestorage.com/my-books`,
        },
        'account',
      ),
    ).toEqual({ ...EMPTY_KEYS, account: ACCOUNT, bucket: 'my-books' })
    expect(tidied({ ...RIGHT, key: ` ${'a'.repeat(32)} ` }, 'key')).toEqual(
      RIGHT,
    )
    const same = { ...RIGHT }
    expect(tidied(same, 'secret')).toBe(same)
  })

  it('turns Connect on with five right shapes only', () => {
    expect(isReady(RIGHT, true)).toBe(true)
    expect(isReady(RIGHT, false)).toBe(false)
    expect(isReady({ ...RIGHT, bucket: '' }, true)).toBe(false)
    expect(isReady({ ...RIGHT, site: 'http://a.example.com' }, true)).toBe(
      false,
    )
    expect(secretIsRight('b'.repeat(64))).toBe(true)
    expect(secretIsRight('b'.repeat(63))).toBe(false)
    expect(secretIsRight('   ')).toBe(false)
  })

  it('outlines, marks and says a failed check by its code', () => {
    expect(outlinedBy('key')).toEqual(['key', 'secret'])
    expect(outlinedBy('denied')).toEqual(['key', 'secret'])
    expect(outlinedBy('bucket')).toEqual(['account', 'bucket'])
    for (const code of [
      'cors',
      'offline',
      'timeout',
      'other',
      undefined,
    ] as const)
      expect(outlinedBy(code)).toEqual([])
    expect(markedBy('cors')).toBe(3)
    expect(markedBy('key')).toBe(0)
    expect(whyOf('denied')).toBe('denied')
    expect(whyOf('other')).toBeUndefined()
    const [head, reason] = why('my-books').bucket
    expect(failedBlock('bucket', 'ignored', 'my-books')).toEqual({
      head,
      reason,
    })
    expect(failedBlock('other', 'Cloudflare answered 500.', 'b')).toEqual({
      head: 'Cloudflare answered 500.',
      reason: '',
    })
    expect(failedBlock(undefined, undefined, 'b').head).toBe(CHECK_WORDS.other)
  })

  it('opens the form empty, or over Replace with the kept account, bucket and address', () => {
    expect(formValues(null, false)).toEqual(EMPTY_KEYS)
    expect(formValues(summary(), false)).toEqual(EMPTY_KEYS)
    expect(formValues(null, true)).toEqual(EMPTY_KEYS)
    expect(formValues(summary(), true)).toEqual({
      account: ACCOUNT,
      bucket: 'thailand-books',
      key: '',
      site: 'https://photos.example.com',
    })
  })

  it('reads the kept key’s page: the tail, when it was checked, a fresh setup’s age and note', () => {
    const now = new Date(2026, 11, 15, 14, 30)
    const at = (h: number, m: number, day = 15) =>
      new Date(2026, 11, day, h, m).getTime()
    const checked = keptView(
      summary({ status: { checkedAtMs: at(14, 2), ok: true } }),
      now,
    )
    expect(checked).toEqual({
      kept: {
        account: ACCOUNT,
        bucket: 'thailand-books',
        key: '9f2c',
        site: 'https://photos.example.com',
      },
      bucket: 'thailand-books',
      checked: 'today at 14:02',
    })
    expect(
      keptView(
        summary({ status: { checkedAtMs: at(9, 10, 3), ok: true } }),
        now,
      ).checked,
    ).toBe('3 Dec at 09:10')
    const fresh = keptView(
      summary({
        origin: 'setup',
        provisionedAtMs: at(14, 27),
        setupTokenLeft: true,
      }),
      now,
    )
    expect(fresh.checked).toBe('3 minutes ago')
    expect(fresh.fresh).toEqual({ tokenLeft: true })
    // past FRESH_MS: the setup's time as a check's
    const old = keptView(
      summary({ origin: 'setup', provisionedAtMs: at(14, 0) }),
      now,
    )
    expect(old.fresh).toBeUndefined()
    expect(old.checked).toBe('today at 14:00')
    // a check after the setup: no longer fresh
    expect(
      keptView(
        summary({
          origin: 'setup',
          provisionedAtMs: at(14, 27),
          status: { checkedAtMs: at(14, 29), ok: true },
        }),
        now,
      ).fresh,
    ).toBeUndefined()
    expect(keptView(summary(), now).checked).toBe('')
  })

  it('names the setup token as setupTemplateUrl does', () => {
    expect(new URL(setupTemplateUrl()).searchParams.get('name')).toBe(
      TOKEN_NAME,
    )
  })
})
