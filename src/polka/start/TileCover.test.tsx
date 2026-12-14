import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const cover = vi.hoisted(() => ({
  url: undefined as string | undefined,
  keys: [] as (string | undefined)[],
}))
vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: (key: string | undefined) => {
    cover.keys.push(key)
    return cover.url
  },
}))

const { TileCover } = await import('./TileCover')

afterEach(() => {
  cleanup()
  cover.url = undefined
  cover.keys = []
})

describe('TileCover', () => {
  it('is the cloth with the title when no picture is cached', () => {
    const { container } = render(
      <TileCover
        summary={{
          id: 'b',
          title: 'Ruby',
          coverCacheKey: 'k1',
          coverBackFill: '#e8e2d6',
        }}
        width={160}
      />,
    )
    const root = container.querySelector<HTMLElement>('.po-tilecover')
    expect(root?.dataset.cover).toBe('cloth')
    expect(root?.style.backgroundColor).not.toBe('')
    expect(container.querySelector('img')).toBeNull()
    const title = container.querySelector<HTMLElement>('.po-tilecover-title')
    expect(title?.textContent).toBe('Ruby')
    expect(title?.style.color).not.toBe('var(--on-ink)')
    expect(title?.style.color).not.toBe('')
    expect(cover.keys).toContain('k1')
  })

  it('draws the cached picture at coverCenter, title light on it', () => {
    cover.url = 'blob:cover'
    const { container } = render(
      <TileCover
        summary={{
          id: 'b',
          title: '',
          coverCacheKey: 'k2',
          coverCenter: { x: 0.25, y: 0.75 },
        }}
        width={213}
      />,
    )
    const root = container.querySelector<HTMLElement>('.po-tilecover')
    expect(root?.dataset.cover).toBe('photo')
    expect(root?.getAttribute('style')).toBeNull()
    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toBe('blob:cover')
    expect(img?.getAttribute('draggable')).toBe('false')
    expect(img?.style.objectPosition).toBe('25% 75%')
    const title = container.querySelector<HTMLElement>('.po-tilecover-title')
    expect(title?.textContent).toBe('Untitled book')
    expect(title?.style.color).toBe('var(--on-ink)')
  })

  it('leaves the picture where the kit puts it with no coverCenter', () => {
    cover.url = 'blob:cover'
    const { container } = render(
      <TileCover summary={{ id: 'b', title: 'Lake' }} width={160} />,
    )
    expect(container.querySelector('img')?.style.objectPosition).toBe('')
  })
})
