import { describe, expect, it } from 'vitest'
import { CHECK_WORDS } from '../../editor/hosting/hostingWords'
import { PENDING_PROGRESS } from '../../editor/hostingSetupModel'
import { setupTemplateUrl, type Discovery } from '../../publish/provision'
import { SETUP } from '../kitSettings'
import {
  focusAfter,
  setupHrefs,
  setupView,
  tokenKept,
  tokenRight,
  type SetupState,
} from './setupModel'

const ACCOUNT = '0123456789abcdef0123456789abcdef'
const DISCOVERY: Discovery = {
  ok: true,
  tokenId: 'f'.repeat(32),
  accounts: [{ id: ACCOUNT, name: 'Nora Lind' }],
  zonesByAccount: {
    [ACCOUNT]: [
      { id: 'z1', name: 'example.com', status: 'active' },
      { id: 'z2', name: 'nora.photo', status: 'active' },
      { id: 'z3', name: 'later.org', status: 'pending' },
    ],
  },
  bucketsByAccount: { [ACCOUNT]: ['pb-books-nora-photo'] },
  defaultAccountId: ACCOUNT,
  r2On: true,
  bucketWriteGroupId: 'grp',
}

const STEP_ONE: SetupState = {
  step: 1,
  checking: false,
  accountId: '',
  first: 'books',
  zone: '',
  progress: PENDING_PROGRESS,
  running: false,
  done: false,
}

const STEP_TWO: SetupState = {
  ...STEP_ONE,
  step: 2,
  discovery: DISCOVERY,
  accountId: ACCOUNT,
  zone: 'example.com',
}

const rows = (...states: string[]) =>
  ({ rows: states }) as SetupState['progress']

describe('setupModel', () => {
  it('Continue follows the product’s token shape, not the kit’s 40 letters alone', () => {
    expect(tokenRight('a'.repeat(40))).toBe(true)
    expect(tokenRight(` ${'a'.repeat(40)} `)).toBe(true)
    expect(tokenRight('a'.repeat(39))).toBe(false)
    expect(tokenRight('a'.repeat(201))).toBe(false)
    expect(tokenRight(`${'a'.repeat(40)}!`)).toBe(false)
    expect(tokenRight('')).toBe(false)
  })

  it('hrefs: the product’s token template; Cloudflare’s chooser until the account is known, then its own pages', () => {
    expect(setupHrefs('')).toEqual({
      create: setupTemplateUrl(),
      signUp: SETUP.one.signUpHref,
      turnOn: 'https://dash.cloudflare.com/?to=/:account/r2/overview',
      addDomain: 'https://dash.cloudflare.com/?to=/:account/add-site',
      buyDomain: 'https://dash.cloudflare.com/?to=/:account/domains/register',
    })
    expect(setupHrefs(ACCOUNT).turnOn).toBe(
      `https://dash.cloudflare.com/${ACCOUNT}/r2/overview`,
    )
    expect(setupHrefs(ACCOUNT).buyDomain).toBe(
      `https://dash.cloudflare.com/${ACCOUNT}/domains/register`,
    )
  })

  it('HS01: step 1 at rest: no stop, nothing checking, the six rows waiting', () => {
    const view = setupView(STEP_ONE)
    expect(view).toMatchObject({ step: 1, checking: false, at: 0 })
    expect(view.stop).toBeUndefined()
    expect(view.fail).toBeUndefined()
    expect(view.account).toBeUndefined()
    expect(view.rows).toHaveLength(6)
    expect(view.hrefs).toEqual(setupHrefs(''))
    // after Change the account read before stays in the machine, but no account is known: the chooser's links,
    // no site from a domain picked before
    const changed = setupView({
      ...STEP_ONE,
      accountId: ACCOUNT,
      zone: 'example.com',
    })
    expect(changed.hrefs).toEqual(setupHrefs(''))
    expect(changed.site).toBe('')
  })

  it('HS04, HS05: R2 off; refused for API Tokens (the kit’s block); refused otherwise and other failures (the product’s words)', () => {
    const r2 = setupView({
      ...STEP_ONE,
      discovery: { ...DISCOVERY, r2On: false },
      accountId: ACCOUNT,
      stop: { kind: 'r2-off' },
    })
    expect(r2.stop).toBe('r2off')
    expect(r2.hrefs.turnOn).toBe(setupHrefs(ACCOUNT).turnOn)
    const kit = setupView({
      ...STEP_ONE,
      stop: {
        kind: 'refused',
        code: 'missing-permission',
        message:
          'This token is missing API Tokens · Edit. Create it again from the link above.',
      },
    })
    expect(kit).toMatchObject({ stop: 'refused' })
    expect(kit.fail).toBeUndefined()
    const zone =
      'This token is missing Zone · Read. Create it again from the link above.'
    expect(
      setupView({
        ...STEP_ONE,
        stop: { kind: 'refused', code: 'missing-permission', message: zone },
      }),
    ).toMatchObject({ fail: { head: SETUP.stops.refused[0], reason: zone } })
    const rejected = setupView({
      ...STEP_ONE,
      stop: { kind: 'refused', code: 'token-rejected', message: 'No.' },
    })
    expect(rejected.stop).toBeUndefined()
    expect(rejected.fail).toEqual({
      head: SETUP.stops.refused[0],
      reason: 'No.',
    })
    expect(
      setupView({
        ...STEP_ONE,
        stop: { kind: 'failed', code: 'offline', message: 'Offline.' },
      }).fail,
    ).toEqual({ head: 'Offline.', reason: '' })
    expect(setupView({ ...STEP_ONE, stop: { kind: 'failed' } }).fail).toEqual({
      head: CHECK_WORDS.other,
      reason: '',
    })
  })

  it('the token kept only by a failure that says nothing about it, once the check on step 1 ended', () => {
    const failed = { ...STEP_ONE, stop: { kind: 'failed' as const } }
    expect(tokenKept(failed)).toBe(true)
    expect(
      tokenKept({ ...failed, stop: { kind: 'failed', code: 'offline' } }),
    ).toBe(true)
    expect(tokenKept({ ...failed, checking: true })).toBe(false)
    expect(tokenKept({ ...failed, step: 2 })).toBe(false)
    expect(tokenKept({ ...STEP_ONE, stop: { kind: 'refused' } })).toBe(false)
    expect(tokenKept({ ...STEP_ONE, stop: { kind: 'r2-off' } })).toBe(false)
    expect(tokenKept(STEP_ONE)).toBe(false)
    expect(tokenKept(STEP_TWO)).toBe(false)
  })

  it('HS06: step 2: the account’s name, its active domains, the site and its bucket (bucketNameFor), reused or new', () => {
    const view = setupView(STEP_TWO)
    expect(view.account).toBe('Nora Lind’s account')
    expect(view.domains).toEqual(['example.com', 'nora.photo'])
    expect(view.stop).toBeUndefined()
    expect(view.waiting).toBeUndefined()
    expect(view.lines).toEqual({
      site: 'books.example.com',
      bucket: 'pb-books-example-com',
      there: false,
    })
    expect(view.addressRight).toBe(true)
    expect(view.hrefs).toEqual(setupHrefs(ACCOUNT))
    expect(setupView({ ...STEP_TWO, zone: 'nora.photo' }).lines).toEqual({
      site: 'books.nora.photo',
      bucket: 'pb-books-nora-photo',
      there: true,
    })
    expect(setupView({ ...STEP_TWO, first: '' }).site).toBe('example.com')
    // a token with two accounts: the one in hand is named
    const OTHER = 'abcdefabcdefabcdefabcdefabcdefab'
    const two = {
      ...DISCOVERY,
      accounts: [{ id: OTHER, name: 'Studio Lind' }, ...DISCOVERY.accounts],
    }
    expect(setupView({ ...STEP_TWO, discovery: two }).account).toBe(
      'Nora Lind’s account',
    )
  })

  it('HS07: a first part of the wrong shape, or no domain picked: Set up hosting off', () => {
    expect(setupView({ ...STEP_TWO, first: 'bad_part' }).addressRight).toBe(
      false,
    )
    expect(setupView({ ...STEP_TWO, first: '-x' }).addressRight).toBe(false)
    expect(setupView({ ...STEP_TWO, zone: '' }).addressRight).toBe(false)
  })

  it('HS08: no active domain: the stop, with the domains still waiting for nameservers', () => {
    const pendingOnly = {
      ...DISCOVERY,
      zonesByAccount: {
        [ACCOUNT]: [
          { id: 'z3', name: 'later.org', status: 'pending' as const },
          { id: 'z4', name: 'soon.net', status: 'pending' as const },
        ],
      },
    }
    const view = setupView({ ...STEP_TWO, discovery: pendingOnly, zone: '' })
    expect(view.stop).toBe('nozone')
    expect(view.waiting).toBe(
      'Waiting for nameservers: later.org, soon.net. It can take up to 24 hours.',
    )
    const none = setupView({
      ...STEP_TWO,
      discovery: { ...DISCOVERY, zonesByAccount: {} },
      zone: '',
    })
    expect(none.stop).toBe('nozone')
    expect(none.waiting).toBeUndefined()
  })

  it('HS09, HS10: the run: the row in hand, the failed one with its reason, six once all are done', () => {
    const running = setupView({
      ...STEP_TWO,
      step: 3,
      running: true,
      progress: rows(
        'done',
        'done',
        'running',
        'pending',
        'pending',
        'pending',
      ),
    })
    expect(running).toMatchObject({ step: 3, checking: true, at: 2 })
    expect(Object.hasOwn(running, 'reason')).toBe(false)
    // the run's step names no stop, even with no domain left in the account
    expect(
      setupView({
        ...STEP_TWO,
        step: 3,
        discovery: { ...DISCOVERY, zonesByAccount: {} },
      }).stop,
    ).toBeUndefined()
    expect(running.rows[2]?.text).toBe('Connect books.example.com')
    expect(running.rows[0]?.code).toBe('pb-books-example-com')
    const failed = setupView({
      ...STEP_TWO,
      step: 3,
      progress: {
        ...rows('done', 'done', 'done', 'failed', 'pending', 'pending'),
        message: 'Try again in a minute.',
      },
    })
    expect(failed).toMatchObject({
      checking: false,
      at: 3,
      reason: 'Try again in a minute.',
    })
    expect(
      setupView({
        ...STEP_TWO,
        step: 3,
        progress: rows('done', 'done', 'done', 'done', 'done', 'warn'),
      }).at,
    ).toBe(6)
    // a message left on step 2 (cancelled) says nothing
    expect(
      setupView({
        ...STEP_TWO,
        progress: { ...PENDING_PROGRESS, message: 'x' },
      }).reason,
    ).toBeUndefined()
  })

  it('focus after a step of the machine', () => {
    expect(focusAfter(STEP_TWO, STEP_ONE)).toBe('token')
    expect(focusAfter({ ...STEP_TWO, step: 3 }, STEP_TWO)).toBe('address')
    expect(
      focusAfter(
        { ...STEP_TWO, step: 3, running: true },
        {
          ...STEP_TWO,
          step: 3,
          progress: { ...PENDING_PROGRESS, message: 'No.' },
        },
      ),
    ).toBe('retry')
    expect(
      focusAfter(
        { ...STEP_TWO, step: 3, running: true },
        { ...STEP_TWO, step: 3 },
      ),
    ).toBeUndefined()
    const checking = { ...STEP_ONE, checking: true }
    expect(focusAfter(checking, STEP_TWO)).toBe('address')
    expect(
      focusAfter(checking, { ...STEP_ONE, stop: { kind: 'r2-off' } }),
    ).toBe('stop')
    expect(
      focusAfter(
        { ...STEP_TWO, checking: true },
        { ...STEP_TWO, discovery: { ...DISCOVERY, zonesByAccount: {} } },
      ),
    ).toBe('stop')
    expect(
      focusAfter(checking, { ...STEP_ONE, stop: { kind: 'failed' } }),
    ).toBe('token')
    expect(focusAfter(checking, STEP_ONE)).toBeUndefined()
    // the kit's own refused block: back to the token
    expect(
      focusAfter(checking, {
        ...STEP_ONE,
        stop: {
          kind: 'refused',
          message: 'This token is missing API Tokens · Edit.',
        },
      }),
    ).toBe('token')
    // a failed row standing, drawn again: nothing moves
    const failedRow = {
      ...STEP_TWO,
      step: 3 as const,
      progress: { ...PENDING_PROGRESS, message: 'No.' },
    }
    expect(focusAfter(failedRow, failedRow)).toBeUndefined()
    expect(focusAfter(STEP_ONE, checking)).toBeUndefined()
    expect(focusAfter(checking, checking)).toBeUndefined()
  })
})
