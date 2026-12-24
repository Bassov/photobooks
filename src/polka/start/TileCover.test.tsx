import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stampOn } from '../../core'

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

/** 200 % (shorthand: the tree's T3 reads a keyed zoom as the interface's size). */
const zoom = 200
const TILE_CROP = { zoom }

afterEach(() => {
  cleanup()
  cover.url = undefined
  cover.keys = []
})

const face = (root: HTMLElement) => {
  const el = root.querySelector<HTMLElement>('.pk-cover[data-face="front"]')
  if (el === null) throw new Error('no face')
  return el
}

describe('TileCover', () => {
  it('is the kit face, Type only on the book’s cloth, when the front has no photo', () => {
    const { container } = render(
      <TileCover
        summary={{
          id: 'b',
          title: 'Ruby',
          coverBackFill: '#e8e2d6',
          coverTitleFont: 'sans',
        }}
      />,
    )
    const el = face(container)
    expect(el.dataset.design).toBe('C')
    expect(el.dataset.photo).toBe('none')
    expect(el.style.getPropertyValue('--cloth')).toBe('#e8e2d6')
    expect(el.style.getPropertyValue('--stamp')).toBe(stampOn('#e8e2d6'))
    const title = el.querySelector<HTMLElement>('.pk-cover-title')
    expect(title?.textContent).toBe('Ruby')
    expect(title?.style.fontFamily).toContain('Inter Variable')
    expect(container.querySelector('img')).toBeNull()
    expect(cover.keys).toEqual([undefined])
  })

  it('is Photo all over with the cached picture laid with the Cover screen’s crop', () => {
    cover.url = 'blob:cover'
    const { container } = render(
      <TileCover
        summary={{
          id: 'b',
          title: 'Lake',
          coverCacheKey: 'k2',
          coverCenter: { x: 0.25, y: 0.75 },
          coverCrop: { ...TILE_CROP, x: 0.25, y: -0.1, turn: 1 },
        }}
      />,
    )
    const el = face(container)
    expect(el.dataset.design).toBe('A')
    expect(el.dataset.photo).toBeUndefined()
    // the product's charcoal cloth with no back fill stored
    expect(el.style.getPropertyValue('--cloth')).toBe('#3e3c3b')
    const img = el.querySelector('img')
    expect(img?.getAttribute('src')).toBe('blob:cover')
    // about the middle, zoomed, moved and turned as the Cover screen (not at the crop's centre)
    expect(img?.style.objectPosition).toBe('50% 50%')
    expect(img?.style.rotate).toBe('90deg')
    const crop = el.querySelector<HTMLElement>('.pk-cover-crop')
    expect(crop?.style.transform).toBe('translate(25.000%, -10.000%) scale(2)')
    expect(el.querySelector('.pk-cover-title')?.textContent).toBe('Lake')
    expect(cover.keys).toContain('k2')
  })

  it('draws the book’s picked design and the front’s typed title, not the book’s title', () => {
    cover.url = 'blob:cover'
    const { container } = render(
      <TileCover
        summary={{
          id: 'b',
          title: 'Trip',
          coverCacheKey: 'k2',
          coverBackFill: '#1f5a73',
          coverDesign: 'cloth-photo',
          coverTitle: 'Summer in the mountains',
        }}
      />,
    )
    const el = face(container)
    expect(el.dataset.design).toBe('B')
    expect(el.style.getPropertyValue('--cloth')).toBe('#1f5a73')
    expect(el.querySelector('.pk-cover-title')?.textContent).toBe(
      'Summer in the mountains',
    )
  })

  it('keeps an emptied front title empty over the book’s title', () => {
    const { container } = render(
      <TileCover
        summary={{
          id: 'b',
          title: 'Trip',
          coverDesign: 'band',
          coverTitle: '',
        }}
      />,
    )
    const el = face(container)
    expect(el.dataset.design).toBe('D')
    expect(el.querySelector('.pk-cover-title')?.textContent).toBe('')
  })

  it('lays the picture about the middle with no crop', () => {
    cover.url = 'blob:cover'
    const { container } = render(
      <TileCover summary={{ id: 'b', title: 'Lake', coverCacheKey: 'k2' }} />,
    )
    const el = face(container)
    expect(el.querySelector('img')?.style.objectPosition).toBe('50% 50%')
    expect(el.querySelector('.pk-cover-crop')).toBeNull()
  })

  it('leaves an empty title empty, as the cell does (the tile’s line says Untitled book)', () => {
    const { container } = render(<TileCover summary={{ id: 'b', title: '' }} />)
    expect(face(container).querySelector('.pk-cover-title')?.textContent).toBe(
      '',
    )
  })

  it('shows the photo’s ground while its picture is on its way', () => {
    const { container } = render(
      <TileCover summary={{ id: 'b', title: 'Hill', coverCacheKey: 'k3' }} />,
    )
    const el = face(container)
    expect(el.dataset.design).toBe('A')
    expect(el.querySelector('img')).toBeNull()
    expect(el.querySelector('.pk-cover-picture')).not.toBeNull()
  })
})
