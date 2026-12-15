import { describe, expect, it, vi } from 'vitest'

// The Library slot reads the session; only its presence matters here.
vi.mock('./sections/Library', () => ({ Library: () => null }))

const { listedSections, shownSection, SLOTS } = await import('./sections')

describe('sections', () => {
  it('lists the built sections only, in the kit order', () => {
    expect(listedSections()).toEqual(['Library', 'Site'])
    expect(SLOTS.Site).not.toBeNull()
    expect(SLOTS['Print shops']).toBeNull()
    expect(SLOTS.Hosting).toBeNull()
  })

  it('lists a section once its slot is built, in the kit order', () => {
    const built = () => null
    expect(listedSections({ ...SLOTS, Site: built, Hosting: built })).toEqual([
      'Library',
      'Hosting',
      'Site',
    ])
  })

  it('shows the section asked for when listed, else the first listed', () => {
    expect(shownSection('Site', ['Library', 'Site'])).toBe('Site')
    expect(shownSection('Hosting', ['Library', 'Site'])).toBe('Library')
    expect(shownSection('Hosting', [])).toBe('Hosting')
  })
})
