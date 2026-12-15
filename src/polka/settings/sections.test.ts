import { describe, expect, it, vi } from 'vitest'

// The Library slot reads the session; only its presence matters here.
vi.mock('./sections/Library', () => ({ Library: () => null }))

const { listedSections, shownSection, SLOTS } = await import('./sections')

describe('sections', () => {
  it('lists the built sections only, in the kit order', () => {
    expect(listedSections()).toEqual([
      'Library',
      'Hosting',
      'Print shops',
      'Site',
    ])
    expect(SLOTS.Site).not.toBeNull()
    expect(SLOTS['Print shops']).not.toBeNull()
    expect(SLOTS.Hosting).not.toBeNull()
  })

  it('lists a section once its slot is built, in the kit order', () => {
    const built = () => null
    expect(listedSections({ ...SLOTS, Hosting: null })).toEqual([
      'Library',
      'Print shops',
      'Site',
    ])
    expect(listedSections({ ...SLOTS, Site: built, Hosting: built })).toEqual([
      'Library',
      'Hosting',
      'Print shops',
      'Site',
    ])
  })

  it('shows the section asked for when listed, else the first listed', () => {
    expect(shownSection('Site', ['Library', 'Site'])).toBe('Site')
    expect(shownSection('Hosting', ['Library', 'Site'])).toBe('Library')
    expect(shownSection('Hosting', [])).toBe('Hosting')
  })
})
