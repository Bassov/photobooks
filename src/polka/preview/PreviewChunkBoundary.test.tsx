import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StaleChunkOutcome } from '../../lib/staleChunkReload'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { PreviewChunkBoundary, STALE_CHUNK_TOAST } from './PreviewChunkBoundary'

const recovery = vi.hoisted(() => ({
  recover: vi.fn<() => Promise<StaleChunkOutcome>>(),
  reloadNow: vi.fn<(discard?: boolean) => Promise<StaleChunkOutcome>>(),
}))

vi.mock('../../editor/staleChunkSession', () => ({
  staleChunkRecovery: () => recovery,
}))

const CHUNK_ERROR = new TypeError(
  'Failed to fetch dynamically imported module: /assets/PreviewOpen-old.js',
)

function Throws({ error }: { error: Error }): never {
  throw error
}

/** The toast standing for the failed part (its words and action). */
function toast() {
  const shown = editorToasts.visible.find((t) => t.key === STALE_CHUNK_TOAST)
  if (!shown) throw new Error('no stale-chunk toast')
  return shown
}

async function settle() {
  await act(async () => {
    await Promise.resolve()
  })
}

function renderFailing(error: Error) {
  const onFailed = vi.fn()
  render(
    <PreviewChunkBoundary onFailed={onFailed}>
      <Throws error={error} />
    </PreviewChunkBoundary>,
  )
  return { onFailed }
}

beforeEach(() => {
  // React reports caught render errors on the console
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  clearToasts()
  vi.restoreAllMocks()
  recovery.recover.mockReset()
  recovery.reloadNow.mockReset()
})

describe('PreviewChunkBoundary', () => {
  it('renders its children while nothing fails', () => {
    render(
      <PreviewChunkBoundary onFailed={vi.fn()}>
        <p>The Preview</p>
      </PreviewChunkBoundary>,
    )
    expect(screen.getByText('The Preview')).toBeTruthy()
  })

  it('a stale chunk gives the Preview up and starts the save-then-reload, no toast while reloading', async () => {
    recovery.recover.mockResolvedValue('reloading')
    const { onFailed } = renderFailing(CHUNK_ERROR)
    await settle()

    expect(onFailed).toHaveBeenCalledOnce()
    expect(recovery.recover).toHaveBeenCalledOnce()
    expect(editorToasts.visible).toHaveLength(0)
  })

  it('when the recovery declines, the toast offers Reload; Reload reloads now', async () => {
    recovery.recover.mockResolvedValue('failed')
    recovery.reloadNow.mockResolvedValue('reloading')
    renderFailing(CHUNK_ERROR)
    await settle()

    expect(toast().text).toBe('Preview could not load')
    expect(toast().more).toBe(
      'Polka may have been updated: reload to get the new version.',
    )
    expect(toast().action?.label).toBe('Reload')
    act(() => {
      toast().action?.onAction?.()
    })
    await settle()
    expect(recovery.reloadNow).toHaveBeenCalledExactlyOnceWith()
    expect(toast().action?.label).toBe('Reload')
  })

  it('a Reload whose save fails asks before losing the edits; Reload anyway discards them', async () => {
    recovery.recover.mockResolvedValue('failed')
    recovery.reloadNow.mockResolvedValue('failed')
    renderFailing(CHUNK_ERROR)
    await settle()
    act(() => {
      toast().action?.onAction?.()
    })
    await settle()

    expect(toast().text).toBe('Your changes could not be saved')
    expect(toast().more).toBe('Reloading now loses them.')
    expect(toast().action?.label).toBe('Reload anyway')
    act(() => {
      toast().action?.onAction?.()
    })
    expect(recovery.reloadNow).toHaveBeenLastCalledWith(true)
  })

  it('any other error is not its own: it goes on up', () => {
    const onFailed = vi.fn()
    expect(() =>
      render(
        <PreviewChunkBoundary onFailed={onFailed}>
          <Throws error={new Error('render broke')} />
        </PreviewChunkBoundary>,
      ),
    ).toThrow('render broke')
    expect(onFailed).not.toHaveBeenCalled()
    expect(recovery.recover).not.toHaveBeenCalled()
  })

  it('a thrown non-Error goes on up as an Error carrying it', () => {
    const value: unknown = 'not an error'
    function ThrowsValue(): never {
      throw value
    }
    let caught: unknown
    try {
      render(
        <PreviewChunkBoundary onFailed={vi.fn()}>
          <ThrowsValue />
        </PreviewChunkBoundary>,
      )
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toBe('The Preview failed')
    expect((caught as Error).cause).toBe('not an error')
  })
})
