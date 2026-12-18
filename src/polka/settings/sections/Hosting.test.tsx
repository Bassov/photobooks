import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HostingSummary } from '../../../publish/credentials'

// The keys machine stands in: its state is set by the test; its calls are recorded.
type State = Record<string, unknown> & { phase: string }
const listeners = new Set<() => void>()
let state: State
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}
const machine = {
  getState: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  load: vi.fn(() => Promise.resolve()),
  connect: vi.fn<
    (
      values: Record<string, string>,
    ) => Promise<{ ok: boolean; errors?: Record<string, string> }>
  >(() =>
    Promise.resolve({
      ok: true,
    }),
  ),
  recheck: vi.fn(() => Promise.resolve()),
  forget: vi.fn(() => Promise.resolve()),
  replace: vi.fn(),
  cancelReplace: vi.fn(),
  setWay: vi.fn(),
}
// The setup way stands in: its own test is `SetupHost.test.tsx`.
vi.mock('../SetupHost', () => ({
  SetupHost: ({ swap, idBase }: { swap: () => void; idBase?: string }) => (
    <>
      <button type="button" onClick={swap}>
        the setup way
      </button>
      <input aria-label="Setup token" id={`${String(idBase)}-token`} />
    </>
  ),
}))
vi.mock('../useKeys', () => ({
  useKeys: () => {
    const now = useSyncExternalStore(machine.subscribe, machine.getState)
    return { state: now, keys: machine }
  },
}))
const { useSyncExternalStore } = await import('react')
const { Hosting } = await import('./Hosting')

const ACCOUNT = '0f3a9c51e2b74d0a8c66f1e9d3b241c2'
const SECRET = 'b'.repeat(64)
const KEPT: HostingSummary = {
  accountId: ACCOUNT,
  bucket: 'thailand-books',
  accessKeyTail: '9f2c',
  publicBaseUrl: 'https://photos.example.com',
  status: { checkedAtMs: Date.now(), ok: true },
}
const NONE = {
  loaded: true,
  phase: 'none',
  summary: null,
  replacing: false,
  way: 'manual',
}

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  listeners.clear()
  vi.clearAllMocks()
})

/** The section in the page's grid, as the Settings screen draws it. */
function draw(start: Partial<State> = {}) {
  state = { ...NONE, ...start }
  const page = document.createElement('section')
  page.className = 'pk-set'
  document.body.append(page)
  return render(<Hosting />, { container: page })
}

const input = (label: string) =>
  screen.getByLabelText<HTMLInputElement>(label, { selector: 'input' })

function fillRight() {
  fireEvent.change(input('Account ID'), { target: { value: ACCOUNT } })
  fireEvent.change(input('Bucket'), { target: { value: 'thailand-books' } })
  fireEvent.change(input('Access key ID'), {
    target: { value: 'a'.repeat(32) },
  })
  fireEvent.change(input('Secret access key'), { target: { value: SECRET } })
  fireEvent.change(input('Site address'), {
    target: { value: 'photos.example.com' },
  })
  fireEvent.blur(input('Site address'))
}

const connect = () => screen.getByRole('button', { name: /^Connect$/ })

describe('Hosting', () => {
  it('draws nothing until the kept summary is read', () => {
    const { container } = draw({ loaded: false })
    expect(container.querySelector('.pk-set-row')).toBeNull()
  })

  it('HK01: no key: the five fields and the help card in the page’s card column, with this origin', () => {
    const { container } = draw()
    expect(container.querySelectorAll('.pk-set-row')).toHaveLength(5)
    const card = container.querySelector(':scope > .pk-set-card')
    expect(card?.textContent).toContain(
      `"AllowedOrigins": ["${location.origin}"]`,
    )
    expect(card?.querySelector('[data-marked]')).toBeNull()
    expect(container.querySelector('.pk-set-swap')?.textContent).toBe(
      'Set up automatically instead',
    )
    expect((connect() as HTMLButtonElement).disabled).toBe(true)
  })

  it('HK02, HK03: shapes said on leave in the kit’s words; Connect on with five right ones; the address tidied', () => {
    draw()
    fireEvent.change(input('Account ID'), { target: { value: '0f3a' } })
    fireEvent.blur(input('Account ID'))
    expect(
      screen.getByText('The account ID is 32 characters, 0–9 and a–f.'),
    ).toBeTruthy()
    fireEvent.change(input('Secret access key'), { target: { value: 'x' } })
    fireEvent.blur(input('Secret access key'))
    expect(
      screen.getByText('The secret is 64 characters, 0–9 and a–f.'),
    ).toBeTruthy()
    // a message goes as soon as the value is right
    fillRight()
    expect(
      screen.queryByText('The account ID is 32 characters, 0–9 and a–f.'),
    ).toBeNull()
    expect(input('Site address').value).toBe('https://photos.example.com')
    expect((connect() as HTMLButtonElement).disabled).toBe(false)
  })

  it('reads the secret once at Connect and hands it to the machine; nothing else holds it', async () => {
    const { container } = draw()
    fillRight()
    fireEvent.click(connect())
    await waitFor(() => {
      expect(machine.connect).toHaveBeenCalledTimes(1)
    })
    expect(machine.connect.mock.calls[0]?.[0]).toEqual({
      accountId: ACCOUNT,
      bucket: 'thailand-books',
      accessKeyId: 'a'.repeat(32),
      secretAccessKey: SECRET,
      publicBaseUrl: 'https://photos.example.com',
    })
    expect(JSON.stringify(state)).not.toContain(SECRET)
    const said = [...container.querySelectorAll('*')].flatMap((el) =>
      [...el.attributes]
        .filter((a) => a.name.startsWith('aria-') || a.name === 'title')
        .map((a) => a.value),
    )
    expect(said.join(' ')).not.toContain(SECRET)
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain(SECRET)
    expect(location.href).not.toContain(SECRET)
  })

  it('a refused connect says its fields in the kit’s words', async () => {
    machine.connect.mockResolvedValueOnce({
      ok: false,
      errors: { publicBaseUrl: 'Use https://.' },
    })
    draw()
    fillRight()
    fireEvent.click(connect())
    expect(await screen.findByText('Use https://.')).toBeTruthy()
  })

  it('HK04–HK07: checking, then a failure: the block, the outlines, step 3 marked, focus on the first outlined', () => {
    const { container } = draw()
    fillRight()
    act(() => {
      set({ phase: 'checking' })
    })
    expect(input('Bucket').readOnly).toBe(true)
    expect(screen.getByRole('status').textContent).toBe('Checking the key')
    // a change while read-only is not a leave
    fireEvent.blur(input('Bucket'))
    act(() => {
      set({ phase: 'failed', code: 'key', message: 'm' })
    })
    expect(container.querySelector('.pk-fail-h')?.textContent).toBe(
      'Cloudflare does not recognise the key',
    )
    expect(document.activeElement).toBe(input('Access key ID'))
    expect(input('Secret access key').value).toBe(SECRET)
    expect(
      container.querySelectorAll('.pk-field-root[data-invalid]'),
    ).toHaveLength(2)
    // an outline goes when its field changes
    fireEvent.change(input('Access key ID'), {
      target: { value: 'b'.repeat(32) },
    })
    expect(
      container.querySelectorAll('.pk-field-root[data-invalid]'),
    ).toHaveLength(1)

    act(() => {
      set({ phase: 'checking' })
    })
    act(() => {
      set({ phase: 'failed', code: 'cors', message: 'm' })
    })
    expect(container.querySelector('[data-marked]')?.textContent).toContain(
      'CORS',
    )

    act(() => {
      set({ phase: 'checking' })
    })
    act(() => {
      set({
        phase: 'failed',
        code: 'other',
        message: 'Something went wrong. Try again.',
      })
    })
    expect(container.querySelector('.pk-fail-h')?.textContent).toBe(
      'Something went wrong. Try again.',
    )
    expect(document.activeElement).toBe(connect())
  })

  it('outlines, the block and the marked step belong to a failed check only; a shape is said on leave, not while typing or checking', () => {
    // a code left from an earlier check draws nothing outside `failed`
    const stale = draw({ phase: 'none', code: 'cors', message: 'm' })
    expect(stale.container.querySelector('.pk-fail')).toBeNull()
    expect(stale.container.querySelector('[data-marked]')).toBeNull()
    expect(
      stale.container.querySelectorAll('.pk-field-root[data-invalid]'),
    ).toHaveLength(0)
    // typing is not leaving: no sentence yet
    fireEvent.change(input('Account ID'), { target: { value: '0f3a' } })
    expect(
      screen.queryByText('The account ID is 32 characters, 0–9 and a–f.'),
    ).toBeNull()
    // nor is a leave while checking
    act(() => {
      set({ phase: 'checking' })
    })
    fireEvent.blur(input('Account ID'))
    expect(
      screen.queryByText('The account ID is 32 characters, 0–9 and a–f.'),
    ).toBeNull()
    cleanup()
    document.body.replaceChildren()

    // a form opened over a failed check: its fields outlined, focus left where it was
    const { container } = draw({ phase: 'failed', code: 'key', message: 'm' })
    expect(
      container.querySelectorAll('.pk-field-root[data-invalid]'),
    ).toHaveLength(2)
    expect(document.activeElement).toBe(document.body)
    // another field changing keeps both outlines
    fireEvent.change(input('Bucket'), { target: { value: 'other-books' } })
    expect(
      container.querySelectorAll('.pk-field-root[data-invalid]'),
    ).toHaveLength(2)
  })

  it('the kept key says no failure outside a failed re-check', () => {
    const { container } = draw({
      phase: 'connected',
      summary: KEPT,
      code: 'key',
    })
    expect(container.querySelector('.pk-fail-r')).toBeNull()
  })

  it('HK08–HK10: the kept key; Check again; focus on Check again when connected, on Replace when failed', () => {
    const { container } = draw({ phase: 'connected', summary: KEPT })
    expect(container.querySelector('.pk-set-card')).toBeNull()
    expect(screen.getByText('…9f2c')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Connected')
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }))
    expect(machine.recheck).toHaveBeenCalledTimes(1)
    act(() => {
      set({ phase: 'checking' })
    })
    expect(screen.getByRole('status').textContent).toBe('Checking the key')
    act(() => {
      set({ phase: 'connected' })
    })
    expect(document.activeElement?.textContent).toBe('Check again')
    act(() => {
      set({ phase: 'checking' })
    })
    act(() => {
      set({ phase: 'failed', code: 'key', message: 'm' })
    })
    expect(container.querySelector('.pk-fail-r')?.textContent).toMatch(
      /^It may have been deleted or replaced\. Replace the key to publish again\. Checked today at /,
    )
    expect(screen.getByRole('status').textContent).toBe('')
    expect(document.activeElement?.textContent).toBe('Replace key…')
  })

  it('a fresh setup says Hosting is set up', () => {
    draw({
      phase: 'connected',
      summary: {
        ...KEPT,
        status: null,
        origin: 'setup',
        provisionedAtMs: Date.now(),
      },
    })
    expect(screen.getByRole('status').textContent).toBe('Hosting is set up')
    expect(
      screen.getByText(
        'The address is new: it can take a few minutes to start working.',
      ),
    ).toBeTruthy()
  })

  it('HK11: Replace: the kept account, bucket and address, the key fields empty, focus on the key; Cancel', () => {
    draw({ phase: 'none', summary: KEPT, replacing: true })
    expect(input('Account ID').value).toBe(ACCOUNT)
    expect(input('Access key ID').value).toBe('')
    expect(input('Secret access key').value).toBe('')
    expect(document.activeElement).toBe(input('Access key ID'))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(machine.cancelReplace).toHaveBeenCalledTimes(1)
  })

  it('HK11, HK12: Replace key… and Forget key… call the machine; after Forget the first field takes focus', async () => {
    draw({ phase: 'connected', summary: KEPT })
    fireEvent.click(screen.getByRole('button', { name: 'Replace key…' }))
    expect(machine.replace).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Forget key…' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Forget key' }))
    expect(machine.forget).toHaveBeenCalledTimes(1)
    act(() => {
      set({ phase: 'none', summary: null, way: 'manual' })
    })
    await waitFor(() => {
      expect(document.activeElement).toBe(input('Account ID'))
    })
  })

  it('M298: Replace key… then Cancel: the kept key, focus on Check again (the kit’s cancel)', () => {
    draw({ phase: 'connected', summary: KEPT, replacing: true })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(machine.cancelReplace).toHaveBeenCalledTimes(1)
    act(() => {
      set({ phase: 'connected', replacing: false })
    })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Check again' }),
    )
  })

  it('a kept key’s page that changes with no check ending moves no focus', () => {
    draw({ phase: 'connected', summary: KEPT })
    act(() => {
      set({ phase: 'checking' })
    })
    act(() => {
      set({ phase: 'checking', summary: { ...KEPT } })
    })
    expect(document.activeElement).toBe(document.body)
    act(() => {
      set({ phase: 'failed', code: 'auth' })
    })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Replace key…' }),
    )
    screen.getByRole('button', { name: 'Replace key…' }).blur()
    act(() => {
      set({ phase: 'failed', code: 'network' })
    })
    expect(document.activeElement).toBe(document.body)
  })

  it('M298: Forget key on a key the setup made: focus on the setup’s token field', async () => {
    draw({ phase: 'connected', summary: KEPT, way: 'setup' })
    act(() => {
      set({ phase: 'none', summary: null })
    })
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText('Setup token'))
    })
  })

  it('no key, the setup way: the steps, no keys form; its swap link opens the keys way', () => {
    draw({ way: 'setup' })
    expect(screen.queryByLabelText('Account ID')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'the setup way' }))
    expect(machine.setWay).toHaveBeenCalledExactlyOnceWith('manual')
  })

  it('the keys way links to the setup way; over a kept key being replaced it does not', () => {
    const { unmount } = draw()
    fireEvent.click(screen.getByText('Set up automatically instead'))
    expect(machine.setWay).toHaveBeenCalledExactlyOnceWith('setup')
    unmount()
    draw({ phase: 'none', summary: KEPT, replacing: true, way: 'setup' })
    expect(screen.queryByRole('button', { name: 'the setup way' })).toBeNull()
    expect(document.querySelector('.pk-set-swap')).toBeNull()
  })

  it('a setup that ends while the section stands: the kept key, focus on Check again', () => {
    draw({ way: 'setup' })
    act(() => {
      set({ phase: 'connected', summary: KEPT })
    })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Check again' }),
    )
  })
})
