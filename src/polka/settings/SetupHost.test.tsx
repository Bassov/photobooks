import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PENDING_PROGRESS } from '../../editor/hostingSetupModel'
import type { Discovery } from '../../publish/provision'
import type { SetupState } from './setupModel'

// The setup machine stands in: its state is set by the test; its calls are recorded.
const listeners = new Set<() => void>()
let state: SetupState
const set = (patch: Partial<SetupState>) => {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}
const machine = {
  getState: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  start: vi.fn<(token: string) => Promise<void>>(() => Promise.resolve()),
  checkAgain: vi.fn(() => Promise.resolve()),
  change: vi.fn(),
  setAddress: vi.fn(),
  run: vi.fn(() => Promise.resolve()),
  retry: vi.fn(() => Promise.resolve()),
  cancel: vi.fn(),
}
vi.mock('./useSetup', () => ({
  useSetup: () => {
    const now = useSyncExternalStore(machine.subscribe, machine.getState)
    return { state: now, setup: machine }
  },
}))
const { useSyncExternalStore } = await import('react')
const { SetupHost } = await import('./SetupHost')

const ACCOUNT = '0123456789abcdef0123456789abcdef'
const TOKEN = `tok${'A'.repeat(40)}`
const DISCOVERY: Discovery = {
  ok: true,
  tokenId: 'f'.repeat(32),
  accounts: [{ id: ACCOUNT, name: 'Nora Lind' }],
  zonesByAccount: {
    [ACCOUNT]: [
      { id: 'z1', name: 'example.com', status: 'active' },
      { id: 'z2', name: 'nora.photo', status: 'active' },
    ],
  },
  bucketsByAccount: { [ACCOUNT]: [] },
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

afterEach(() => {
  cleanup()
  listeners.clear()
  vi.clearAllMocks()
})

const swap = vi.fn()
function draw(start: Partial<SetupState> = {}) {
  state = { ...STEP_ONE, ...start }
  return render(<SetupHost swap={swap} />)
}

const tokenField = () =>
  screen.getByLabelText<HTMLInputElement>('Setup token', { selector: 'input' })
const button = (name: string) => screen.getByRole('button', { name })
function need<T>(value: T | null): T {
  if (value === null) throw new Error('not found')
  return value
}

describe('SetupHost', () => {
  it('HS01, HS02: the token read once at Continue, the field empty in the same frame, handed to the machine only', () => {
    const { container } = draw()
    expect(
      screen.getByText('Create a setup token').closest('a')?.href,
    ).toContain('permissionGroupKeys=')
    fireEvent.change(tokenField(), { target: { value: 'short' } })
    expect(button('Continue')).toHaveProperty('disabled', true)
    fireEvent.change(tokenField(), { target: { value: TOKEN } })
    const press = button('Continue')
    expect(press).toHaveProperty('disabled', false)
    fireEvent.click(press)
    expect(machine.start).toHaveBeenCalledExactlyOnceWith(TOKEN)
    expect(tokenField().value).toBe('')
    expect(container.innerHTML).not.toContain(TOKEN)
    expect(
      [...container.querySelectorAll('input')].some((el) =>
        el.getAttribute('value')?.includes(TOKEN),
      ),
    ).toBe(false)
    act(() => {
      set({ checking: true })
    })
    expect(button('Checking…')).toBeTruthy()
    expect(tokenField().readOnly).toBe(true)
  })

  /** The machine's check: it ends in `end` (a patch of the state), resolved by the test. */
  function checkEnds(end: Partial<SetupState>) {
    let finish: () => void = () => undefined
    machine.start.mockImplementationOnce(() => {
      set({ checking: true })
      return new Promise<void>((resolve) => {
        finish = () => {
          set({ checking: false, ...end })
          resolve()
        }
      })
    })
    return async () => {
      await act(async () => {
        finish()
        await Promise.resolve()
      })
    }
  }
  const OFFLINE: Partial<SetupState> = {
    stop: { kind: 'failed', code: 'offline', message: 'You’re offline.' },
  }
  const press = () => {
    fireEvent.change(tokenField(), { target: { value: TOKEN } })
    fireEvent.click(button('Continue'))
  }

  it('offline: the token back in the same field once the check ends, Continue on, a second press checks it again', async () => {
    draw()
    const end = checkEnds(OFFLINE)
    press()
    const field = tokenField()
    expect(field.value).toBe('')
    expect(field.readOnly).toBe(true)
    await end()
    expect(tokenField()).toBe(field)
    expect(field.value).toBe(TOKEN)
    expect(field.getAttribute('value')).toBeNull()
    expect(document.activeElement).toBe(field)
    fireEvent.click(button('Continue'))
    expect(machine.start).toHaveBeenLastCalledWith(TOKEN)
    expect(machine.start).toHaveBeenCalledTimes(2)
    expect(field.value).toBe('')
  })

  it('refused or read: the field stays empty', async () => {
    draw()
    let end = checkEnds({
      stop: { kind: 'refused', code: 'token-rejected', message: 'Refused.' },
    })
    press()
    await end()
    expect(tokenField().value).toBe('')
    expect(button('Continue')).toHaveProperty('disabled', true)
    end = checkEnds({ stop: { kind: 'r2-off' } })
    press()
    await end()
    expect(
      screen.queryByLabelText('Setup token', { selector: 'input' }),
    ).toBeNull()
    act(() => {
      set({ ...STEP_ONE, stop: undefined })
    })
    end = checkEnds(STEP_TWO)
    press()
    await end()
    expect(
      screen.queryByLabelText('Setup token', { selector: 'input' }),
    ).toBeNull()
    act(() => {
      set(STEP_ONE)
    })
    expect(tokenField().value).toBe('')
  })

  it('a press the machine turns away (no check ran) after an offline stop: the field stays empty', async () => {
    draw(OFFLINE)
    press()
    await act(async () => {
      await Promise.resolve()
    })
    expect(machine.start).toHaveBeenCalledExactlyOnceWith(TOKEN)
    expect(tokenField().value).toBe('')
  })

  it('offline, but something new typed meanwhile: their text stays', async () => {
    draw()
    const end = checkEnds(OFFLINE)
    press()
    tokenField().value = 'mine'
    await end()
    expect(tokenField().value).toBe('mine')
  })

  it('offline, but the panel closed meanwhile: opened again, the field is empty', async () => {
    const drawn = draw()
    const end = checkEnds(OFFLINE)
    press()
    const gone = tokenField()
    drawn.unmount()
    await end()
    expect(gone.value).toBe('')
    render(<SetupHost swap={swap} />)
    expect(tokenField().value).toBe('')
  })

  it('builds its ids on the id base it is given (Hosting’s, for the focus after Forget key)', () => {
    state = { ...STEP_ONE }
    render(<SetupHost swap={swap} idBase="hosting" />)
    expect(tokenField().id).toBe('hosting-token')
  })

  it('HS03: a wrong shape is said once the field is left', () => {
    const { container } = draw()
    fireEvent.change(tokenField(), { target: { value: 'nope!' } })
    fireEvent.blur(tokenField())
    expect(container.textContent).toContain(
      'This does not look like a Cloudflare API token.',
    )
  })

  it('a stop’s Check again goes to the machine’s kept client, no token read', () => {
    draw({ stop: { kind: 'r2-off' }, discovery: DISCOVERY, accountId: ACCOUNT })
    fireEvent.click(button('Check again'))
    expect(machine.checkAgain).toHaveBeenCalledOnce()
    expect(machine.start).not.toHaveBeenCalled()
  })

  it('HS06, HS07: the address typed is kept here, tidied in the machine; a wrong part said on leave', () => {
    const { container } = draw(STEP_TWO)
    const first = screen.getByRole('textbox', {
      name: 'First part of the address',
    })
    expect(document.activeElement).not.toBe(first)
    fireEvent.change(first, { target: { value: ' Photos ' } })
    expect(machine.setAddress).toHaveBeenLastCalledWith({ first: ' Photos ' })
    fireEvent.blur(first)
    expect(first).toHaveProperty('value', 'photos')
    fireEvent.change(first, { target: { value: 'bad_part' } })
    fireEvent.blur(first)
    expect(container.textContent).toContain(
      'Use a–z, 0–9 and hyphens, like books.',
    )
    fireEvent.change(first, { target: { value: 'good' } })
    expect(container.textContent).not.toContain('like books.')
    fireEvent.click(button('Set up hosting'))
    expect(machine.run).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByText('Change'))
    expect(machine.change).toHaveBeenCalledOnce()
    fireEvent.click(
      screen.getByText('Already have a bucket? Enter its keys yourself'),
    )
    expect(swap).toHaveBeenCalledOnce()
  })

  it('HS07: the first part’s sentence: none at first or while typing; said on a wrong leave, kept while wrong, gone once right', () => {
    const { container } = draw(STEP_TWO)
    const WRONG = 'Use a–z, 0–9 and hyphens, like books.'
    const first = screen.getByRole('textbox', {
      name: 'First part of the address',
    })
    expect(container.textContent).not.toContain(WRONG)
    fireEvent.change(first, { target: { value: 'bad_part' } })
    expect(container.textContent).not.toContain(WRONG)
    fireEvent.blur(first)
    expect(container.textContent).toContain(WRONG)
    fireEvent.change(first, { target: { value: 'still_bad' } })
    expect(container.textContent).toContain(WRONG)
    fireEvent.change(first, { target: { value: 'fine' } })
    fireEvent.blur(first)
    expect(container.textContent).not.toContain(WRONG)
  })

  it('HS06: a domain picked goes to the machine', () => {
    const { container } = draw(STEP_TWO)
    fireEvent.change(need(container.querySelector('select')), {
      target: { value: 'nora.photo' },
    })
    expect(machine.setAddress).toHaveBeenCalledExactlyOnceWith({
      zone: 'nora.photo',
    })
  })

  it('the account read: focus on the address; Change: an empty token field takes focus', () => {
    draw({ checking: true })
    act(() => {
      set(STEP_TWO)
    })
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'First part of the address' }),
    )
    act(() => {
      set(STEP_ONE)
    })
    expect(document.activeElement).toBe(tokenField())
    expect(tokenField().value).toBe('')
  })

  it('HS10: a failed row: Try again and Cancel call the machine; focus on Try again', () => {
    draw({ ...STEP_TWO, step: 3, running: true })
    expect(
      screen.queryByText('Already have a bucket? Enter its keys yourself'),
    ).toBeNull()
    act(() => {
      set({
        running: false,
        progress: {
          rows: ['done', 'done', 'failed', 'pending', 'pending', 'pending'],
          message: 'Taken.',
        },
      })
    })
    expect(document.activeElement).toBe(button('Try again'))
    fireEvent.click(button('Try again'))
    fireEvent.click(button('Cancel'))
    expect(machine.retry).toHaveBeenCalledOnce()
    expect(machine.cancel).toHaveBeenCalledOnce()
  })
})
