// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { sampleShelf } from '../shelf/model/sampleShelf'
import { renderSitePage } from './renderSitePage'
import { sampleSiteInput } from './sampleSite'

// rd-prod-w8 §6 P47b H2: the page is written where there is no DOM (the export's worker)
describe('renderSitePage with no document', () => {
  it('writes a catalog and a book page', () => {
    expect(typeof document).toBe('undefined')

    const catalog = renderSitePage(sampleShelf(20, 'https://polka.example'), {
      css: [],
    })
    const book = renderSitePage(sampleSiteInput('?book=sea'), { css: [] })

    expect(catalog).toMatch(/^<!doctype html>.*<ol class="ps-ns-list is-long"/s)
    expect(book).toContain('<h2 class="ps-ns-title">Sea</h2>')
  })
})
