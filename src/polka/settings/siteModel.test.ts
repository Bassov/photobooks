import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  getSiteSettings,
  resetSiteSettingsForTests,
} from '../../editor/siteSettingsStore'
import { keepSite, SITE_LIMITS, siteValues, useSiteValues } from './siteModel'

afterEach(() => {
  resetSiteSettingsForTests()
})

describe('siteModel', () => {
  it('reads absent values as empty fields', () => {
    expect(siteValues({})).toEqual({ title: '', author: '', intro: '' })
    expect(siteValues({ title: 'T', author: 'A', intro: 'I' })).toEqual({
      title: 'T',
      author: 'A',
      intro: 'I',
    })
  })

  it('keeps a value trimmed with its inner whitespace collapsed', () => {
    keepSite({ title: '  Alps   and\tSea ' })
    expect(getSiteSettings()).toEqual({ title: 'Alps and Sea' })
  })

  it('keeps a pasted line break as a space', () => {
    keepSite({ intro: 'One line\nand another\r\nand a third' })
    expect(getSiteSettings().intro).toBe('One line and another and a third')
  })

  it('keeps one field without touching the others; empty clears it', () => {
    keepSite({ title: 'Alps', author: 'Ann' })
    keepSite({ author: '' })
    expect(getSiteSettings()).toEqual({ title: 'Alps' })
  })

  it('clips the title and the author at 80, the intro at 160', () => {
    expect(SITE_LIMITS).toEqual({ titleMax: 80, authorMax: 80 })
    keepSite({
      title: 't'.repeat(90),
      author: 'a'.repeat(81),
      intro: 'i'.repeat(170),
    })
    const kept = getSiteSettings()
    expect(kept.title).toHaveLength(80)
    expect(kept.author).toHaveLength(80)
    expect(kept.intro).toHaveLength(160)
  })

  it('reads the kept values again when the store changes, the same object while it does not', () => {
    const { result, rerender } = renderHook(() => useSiteValues())
    const first = result.current
    expect(first).toEqual({ title: '', author: '', intro: '' })
    rerender()
    expect(result.current).toBe(first)
    act(() => {
      keepSite({ author: 'Анна Ли' })
    })
    expect(result.current).toEqual({ title: '', author: 'Анна Ли', intro: '' })
  })
})
