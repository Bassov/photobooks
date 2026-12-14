import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BrowserSupportSnapshot } from '../../editor/browserSupport'

const support = vi.hoisted(() => {
  const snap: BrowserSupportSnapshot = {
    supported: false,
    reason: 'mobile',
    variant: 'mobile',
  }
  return { snap, reload: vi.fn() }
})

vi.mock('../../editor/browserSupport', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../editor/browserSupport')>()),
  getBrowserSupport: () => support.snap,
}))
vi.mock('../../editor/reloadUnsupportedPage', () => ({
  reloadUnsupportedPage: support.reload,
}))

const { CHROME_DOWNLOAD_URL, CHROMIUM_BROWSERS, UNSUPPORTED_SHARE_URL } =
  await import('../../editor/browserSupport')
const { BROWSER_URLS, CHROME_URL, TEXTS } = await import('../kitStart')
const { UnsupportedScreen } = await import('./unsupported')
const { FIRST_RUN_PRINTS } = await import('../start/prints')

afterEach(() => {
  cleanup()
  support.reload.mockClear()
})

const snap = (s: Partial<BrowserSupportSnapshot>): BrowserSupportSnapshot => ({
  supported: false,
  reason: 'no-directory-picker',
  ...s,
})

/** The kit's case and the line under its headline, as the screen shows them. */
function shown(s: BrowserSupportSnapshot) {
  support.snap = s
  const { container } = render(<UnsupportedScreen />)
  return {
    reason: container.querySelector('.pk-unsup')?.getAttribute('data-reason'),
    line: container.querySelector('.pk-arrive-sub')?.textContent,
  }
}

describe('UnsupportedScreen: the kit case for a snapshot', () => {
  it.each([
    [
      snap({ reason: 'mobile', variant: 'mobile' }),
      'phone',
      TEXTS.phone.line(),
    ],
    [
      snap({ reason: 'mobile', variant: 'mobile', browserName: 'Safari' }),
      'phone',
      TEXTS.phone.line(),
    ],
    [
      snap({ variant: 'no-api', browserName: 'Google Chrome' }),
      'no-api',
      TEXTS['no-api'].line(),
    ],
    [
      snap({ reason: 'insecure-context', variant: 'no-api' }),
      'no-api',
      TEXTS['no-api'].line(),
    ],
    [
      snap({ reason: 'nested-frame', variant: 'no-api' }),
      'no-api',
      TEXTS['no-api'].line(),
    ],
    [
      snap({ variant: 'other', browserName: 'Firefox' }),
      'other',
      TEXTS.other.line('Firefox'),
    ],
    [
      snap({ variant: 'other', browserName: 'this browser' }),
      'other',
      TEXTS.other.line(),
    ],
    [snap({ variant: 'other' }), 'other', TEXTS.other.line()],
  ])('%o → %s', (s, reason, line) => {
    expect(shown(s)).toEqual({ reason, line })
  })

  it('says This browser when the name is not known', () => {
    expect(shown(snap({ variant: 'other' })).line).toContain(
      'This browser does not let a website do that.',
    )
  })

  it("lays the first run's loose prints on the book (M282)", () => {
    support.snap = snap({ variant: 'no-api' })
    const { container } = render(<UnsupportedScreen />)
    expect(container.querySelectorAll('.pk-ebook .pk-print')).toHaveLength(
      FIRST_RUN_PRINTS.length,
    )
  })

  it('has no bar menu', () => {
    shown(snap({ variant: 'other', browserName: 'Firefox' }))
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
  })

  it('reloads the page from Reload', () => {
    shown(snap({ reason: 'insecure-context', variant: 'no-api' }))

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))

    expect(support.reload).toHaveBeenCalledOnce()
    expect(support.reload).toHaveBeenCalledWith()
  })
})

describe('the links', () => {
  it("are the kit's addresses", () => {
    expect(CHROMIUM_BROWSERS.map((b) => b.url)).toEqual(
      Object.values(BROWSER_URLS),
    )
    expect(CHROME_DOWNLOAD_URL).toBe(CHROME_URL)
    const brave = CHROMIUM_BROWSERS.find((b) => b.name === 'Brave')
    expect(TEXTS.other.small).toContainEqual({ address: brave?.flag })
  })

  it('are links on the screen to the same addresses', () => {
    shown(snap({ variant: 'other', browserName: 'Firefox' }))
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual([...Object.values(BROWSER_URLS), CHROME_DOWNLOAD_URL])
  })

  it('shares the product address', () => {
    expect(UNSUPPORTED_SHARE_URL).toBe('https://photobooks.app/')
  })
})
