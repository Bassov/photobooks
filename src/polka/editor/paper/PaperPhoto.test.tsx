import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ResolvedItem } from '../../../core'
import { turnedPhotoStyle } from '../../../render/photoLayout'
import { PaperPhoto } from './PaperPhoto'
import type { PaperState } from './usePaper'

afterEach(cleanup)

/** A frame holding photo `a` unless `over` says otherwise. */
function item(over: Partial<ResolvedItem>): ResolvedItem {
  return {
    frameId: 'f',
    rectMm: { x: 10, y: 20, width: 100, height: 50 },
    z: 0,
    rotation: 0,
    assetId: 'a',
    ...over,
  }
}

/** A frame with no photo placed. */
function bare(over: Partial<ResolvedItem>): ResolvedItem {
  const frame = item(over)
  delete frame.assetId
  return frame
}

function state(items: ResolvedItem[]): PaperState {
  return {
    resolved: {
      items,
      pageCuts: [],
      spreadWidthMm: 560,
      spreadHeightMm: 210,
    },
    pxPerMm: 2,
    side: undefined,
    pages: '2–3',
    previewUrlFor: (id) => (id === 'none' ? undefined : `blob:${id}`),
    tierFor: () => undefined,
    isMissingAsset: (id) => id === 'gone',
  }
}

function photoOf(paper: PaperState, frameId = 'f', opacity = 0.4) {
  const { container } = render(
    <PaperPhoto paper={paper} frameId={frameId} opacity={opacity} />,
  )
  return container
}

describe('PaperPhoto', () => {
  it('draws the frame photo uncut at its box, crop and opacity', () => {
    const root = photoOf(
      state([
        item({ frameId: 'other', assetId: 'b' }),
        item({
          sourceCropRect: { x: 0.25, y: 0, width: 0.5, height: 1 },
          adjust: { brightness: 20, contrast: 0, saturation: 0 },
        }),
      ]),
    )
    const box = root.querySelector<HTMLElement>('.po-paper-photo')
    expect(box?.dataset.frameId).toBe('f')
    expect(box?.style).toMatchObject({
      left: '20px',
      top: '40px',
      width: '200px',
      height: '100px',
      opacity: '0.4',
    })
    expect(box?.style.transform).toBe('')
    const img = root.querySelector<HTMLImageElement>('img')
    expect(img?.getAttribute('src')).toBe('blob:a')
    // The crop window as the engine lays it: twice the frame, half left.
    expect(img?.style.width).toBe('200%')
    expect(img?.style.left).toBe('-50%')
    expect(img?.style.filter).toContain('brightness')
  })

  it('turns with its frame and its photo', () => {
    const root = photoOf(
      state([item({ rotation: 12, photoQuarterTurns: 1 })]),
      'f',
      1,
    )
    const box = root.querySelector<HTMLElement>('.po-paper-photo')
    expect(box?.style.transform).toBe('rotate(12deg)')
    expect(root.querySelector('img')?.style.transform).toContain('rotate')
    expect(root.querySelector('img')?.style.filter).toBe('')
  })

  it('turns, straightens and flips the photo as the engine does', () => {
    const cases: [Partial<ResolvedItem>, number, number, boolean, boolean][] = [
      [{ straightenDeg: 3 }, 0, 3, false, false],
      [{ photoFlipH: true }, 0, 0, true, false],
      [{ photoFlipV: true }, 0, 0, false, true],
      [{ photoQuarterTurns: 2 }, 2, 0, false, false],
    ]
    for (const [over, quarters, straighten, h, v] of cases) {
      const drawn = photoOf(state([item(over)]), 'f', 1).querySelector('img')
      const engine = render(
        <img
          alt=""
          style={turnedPhotoStyle(
            { width: 200, height: 100 },
            { x: 0, y: 0, width: 1, height: 1 },
            quarters,
            straighten,
            { h, v },
          )}
        />,
      ).container.querySelector('img')
      expect(drawn?.style.cssText).toBe(engine?.style.cssText)
      cleanup()
    }
  })

  it('draws nothing with no photo to draw', () => {
    const paper = state([
      item({ frameId: 'gone', assetId: 'gone' }),
      item({ frameId: 'none', assetId: 'none' }),
      bare({ frameId: 'empty' }),
      bare({
        frameId: 'text',
        text: { text: 'Привет', styleId: 'body', align: 'left' },
      }),
      // A text frame never holds a photo; were it to, it still draws none.
      item({
        frameId: 'text-with-id',
        text: { text: 'Привет', styleId: 'body', align: 'left' },
      }),
    ])
    for (const id of [
      'gone',
      'none',
      'empty',
      'text',
      'text-with-id',
      'nowhere',
    ]) {
      expect(photoOf(paper, id).innerHTML).toBe('')
    }
  })
})
