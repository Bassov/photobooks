import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exposePaperTestApi } from './paperTestApi'

/** jsdom has no 2d canvas: a context that draws nothing. */
function stubCanvas(blob: Blob | null) {
  const ctx = {
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => {
    done(blob)
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:paper-test')
}

async function show(view?: 'all' | 'old' | 'new') {
  exposePaperTestApi(window)
  await act(async () => {
    await window.__polkaPaper?.show(view)
  })
}

const testIds = () =>
  [...document.querySelectorAll('[data-testid^="paper-"]')].map(
    (el) => (el as HTMLElement).dataset.testid,
  )

beforeEach(() => {
  stubCanvas(new Blob(['png'], { type: 'image/png' }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('paper test page', () => {
  it('draws every paper of the test book', async () => {
    await show()
    expect(document.querySelectorAll('.po-paper-test')).toHaveLength(1)
    expect(testIds()).toEqual([
      'paper-old',
      'paper-new',
      'paper-first',
      'paper-last',
      'paper-cell',
      'paper-photo',
    ])
    const kinds = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="paper-new"] .po-paper-test-slot',
      ),
    ].map((slot) => slot.dataset.kind)
    expect(kinds).toEqual(['empty', 'missing', 'waiting'])
    expect(
      document.querySelector<HTMLElement>(
        '[data-testid="paper-first"] .po-paper-test-box',
      )?.dataset,
    ).toMatchObject({ pages: '1', side: 'right' })
    expect(
      document.querySelector('[data-testid="paper-photo"] .po-paper-photo'),
    ).not.toBeNull()
  })

  it('draws one pair alone, the old or the new, in place of the last', async () => {
    await show('old')
    expect(testIds()).toEqual(['paper-old'])
    await show('new')
    expect(testIds()).toEqual(['paper-new'])
    expect(document.querySelectorAll('.po-paper-test')).toHaveLength(1)
  })

  it('fails with no canvas to draw the photos', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    exposePaperTestApi(window)
    await expect(window.__polkaPaper?.show()).rejects.toThrow('no 2d context')
  })

  it('fails with no photo blob', async () => {
    stubCanvas(null)
    exposePaperTestApi(window)
    await expect(window.__polkaPaper?.show()).rejects.toThrow('no photo blob')
  })
})
