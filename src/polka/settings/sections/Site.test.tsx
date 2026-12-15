import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  getSiteSettings,
  resetSiteSettingsForTests,
  setSiteSettings,
} from '../../../editor/siteSettingsStore'
import { Site } from './Site'

afterEach(() => {
  cleanup()
  resetSiteSettingsForTests()
})

const field = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name })

describe('Site section', () => {
  it('shows the kept values; empty fields show the site fallbacks', () => {
    act(() => {
      setSiteSettings({ title: 'Alps and Sea' })
    })
    render(<Site />)
    expect(field('Site title').value).toBe('Alps and Sea')
    expect(field('Author').placeholder).toBe('Your name')
    expect(field('Intro').placeholder).toBe('A line or two about your books')
  })

  it('keeps on leave and on Enter; the author changes the Intro placeholder at once', () => {
    render(<Site />)
    const author = field('Author')
    fireEvent.change(author, { target: { value: '  Ann   Lee ' } })
    fireEvent.blur(author)
    expect(getSiteSettings()).toEqual({ author: 'Ann Lee' })
    expect(author.value).toBe('Ann Lee')
    expect(field('Intro').placeholder).toBe('Books by Ann Lee.')

    const title = field('Site title')
    fireEvent.change(title, { target: { value: 'Alps' } })
    fireEvent.keyDown(title, { key: 'Enter' })
    expect(getSiteSettings().title).toBe('Alps')
  })

  it('Esc puts back what was kept, keeps nothing and keeps the focus', () => {
    act(() => {
      setSiteSettings({ title: 'Alps' })
    })
    render(<Site />)
    const title = field('Site title')
    title.focus()
    fireEvent.change(title, { target: { value: 'Not this one' } })
    fireEvent.keyDown(title, { key: 'Escape' })
    expect(title.value).toBe('Alps')
    expect(getSiteSettings().title).toBe('Alps')
    expect(document.activeElement).toBe(title)
  })

  it('takes 80 characters in the title and the author, 160 in the Intro', () => {
    render(<Site />)
    expect(field('Site title').maxLength).toBe(80)
    expect(field('Author').maxLength).toBe(80)
    expect(field('Intro').maxLength).toBe(160)
  })
})
