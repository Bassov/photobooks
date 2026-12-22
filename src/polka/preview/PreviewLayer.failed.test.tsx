import { act, cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

const boundary = vi.hoisted(() => ({ onFailed: null as null | (() => void) }))

// The boundary stands in: its own catching is its tests'; here, what the layer does when it gives the Preview up.
vi.mock('./PreviewChunkBoundary', () => ({
  PreviewChunkBoundary: ({
    onFailed,
    children,
  }: {
    onFailed: () => void
    children: ReactNode
  }) => {
    boundary.onFailed = onFailed
    return children
  },
}))
vi.mock('./PreviewOpen', () => ({
  default: () => <div role="dialog" aria-label="Preview" />,
}))

const { PreviewLayer } = await import('./PreviewLayer')
const { closePreview, getPreview, openPreview } = await import('./previewStore')

afterEach(() => {
  act(() => {
    closePreview()
  })
  cleanup()
})

it('a Preview that failed to load closes and leaves the layer empty', async () => {
  render(<PreviewLayer />)
  act(() => {
    openPreview()
  })
  await screen.findByRole('dialog', { name: 'Preview' })

  act(() => {
    boundary.onFailed?.()
  })

  expect(getPreview().open).toBe(false)
  expect(screen.queryByRole('dialog', { name: 'Preview' })).toBeNull()
})
