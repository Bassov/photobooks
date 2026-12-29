import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Book, Frame } from '../../core'
import { makeFrame } from '../../core/testing/fixtures'
import type { SiteBookData } from '../siteInput'
import { SlideContent } from '../SiteSlide'
import { buildSiteTree, SITE_MANIFEST_PATH } from './buildSiteTree'
import {
  derivativesFor,
  fileText,
  makePhotoBook,
  photoHash,
  publishAll,
} from './siteExport.test-helpers'

afterEach(() => {
  cleanup()
})

const CAPTION = 'Harbour at dawn'

const textFrame = (id: string, content: Frame['content']): Frame =>
  makeFrame({
    id,
    kind: 'text',
    content,
    anchorFrameId: 'frame-0',
    rect: { x: 10, y: 200, width: 120, height: 20 },
    z: 2,
  })

/** One spread: a captioned photo (`frame-0`) and text frames bound to it. */
function captionedBook(): Book {
  const book = makePhotoBook('book-sea', 'Sea', [[photoHash(1)]])
  book.assets['asset-000001'] = {
    contentHash: photoHash(1),
    relativePath: 'secret/harbour.jpg',
    sourceRootId: 'root-hidden',
    capturedAt: '2025-07-12T08:35:00',
    meta: { caption: CAPTION, camera: 'X100V' },
  }
  book.spreads[0]?.frames.push(
    textFrame('text-live', { type: 'template', template: '{caption}' }),
    textFrame('text-both', {
      type: 'template',
      template: '{caption} · {camera}',
    }),
    textFrame('text-static', { type: 'static', text: 'Typed words' }),
  )
  return book
}

async function exportedBook(book: Book): Promise<SiteBookData> {
  const { meta, revisions } = publishAll([book])
  const tree = await buildSiteTree({
    meta,
    revisions,
    derivatives: derivativesFor(photoHash(1)),
  })
  const site = JSON.parse(fileText(tree, SITE_MANIFEST_PATH) ?? '') as {
    books: { path: string }[]
  }
  const path = site.books[0]?.path ?? ''
  return JSON.parse(fileText(tree, `${path}book.json`) ?? 'null') as never
}

describe('buildSiteTree live text (review finding 6)', () => {
  it('shows a live {caption} frame on the published page with the photo caption', async () => {
    const page = await exportedBook(captionedBook())

    const { container } = render(
      <SlideContent
        book={page.book}
        images={page.images}
        slide={1}
        width={760}
      />,
    )

    const text = container.textContent
    expect(text).toContain(CAPTION)
    expect(text).toContain(`${CAPTION} · X100V`)
    expect(text).toContain('Typed words')
  })

  it('ships resolved text and keeps asset records empty (no new asset fields)', async () => {
    const book = captionedBook()
    const page = await exportedBook(book)

    expect(page.book.assets).toStrictEqual({ 'photo-1': {} })
    const frames = page.book.spreads[0]?.frames ?? []
    const byId = new Map(frames.map((frame) => [frame.id, frame]))
    expect(byId.get('text-live')?.content).toStrictEqual({
      type: 'static',
      text: CAPTION,
    })
    const source = book.spreads[0]?.frames ?? []
    expect(byId.get('frame-0')).toStrictEqual({
      ...source[0],
      assetId: 'photo-1',
    })
    expect(byId.get('text-static')).toStrictEqual(source[3])
    const json = JSON.stringify(page.book)
    expect(json).not.toMatch(
      /secret|harbour\.jpg|root-hidden|capturedAt|relativePath|"meta"/,
    )
  })
})
