import { describe, expect, it } from 'vitest'
import { applyBookOp, checkBookInvariants, MAX_CROP_ZOOM } from './index'
import {
  removeCoverPhoto,
  setCoverCrop,
  setCoverPhoto,
  setEndpaperCrop,
  setEndpaperPhoto,
  setEndpapersSame,
} from './cover'
import type { Book } from './schema'
import { makeBook, makeBookWithAsset } from './testing/fixtures'

const CROP = { zoom: 1.5, center: { x: 0.25, y: 0.75 } }

function withCoverPhoto(): Book {
  return setCoverPhoto(makeBookWithAsset('a1', { place: false }), 'a1')
}

function withEndpapers(same: boolean): Book {
  const book = setEndpapersSame(makeBookWithAsset('a1', { place: false }), same)
  return setEndpaperPhoto(setEndpaperPhoto(book, 'front', 'a1'), 'back', 'a1')
}

describe('setCoverCrop', () => {
  it('sets the front photo crop, then replaces it', () => {
    const book = withCoverPhoto()
    const first = setCoverCrop(book, CROP)
    expect(first.cover.front).toEqual({
      text: book.cover.front.text,
      assetId: 'a1',
      crop: CROP,
    })
    const second = setCoverCrop(first, { zoom: 2, center: { x: 0.5, y: 0.1 } })
    expect(second.cover.front.crop).toEqual({
      zoom: 2,
      center: { x: 0.5, y: 0.1 },
    })
    expect(second.cover.spine).toBe(book.cover.spine)
    expect(second.cover.back).toBe(book.cover.back)
    expect(checkBookInvariants(second).ok).toBe(true)
  })

  it('clamps zoom and centre and keeps the rotation fields', () => {
    const next = setCoverCrop(withCoverPhoto(), {
      zoom: MAX_CROP_ZOOM + 5,
      center: { x: -1, y: 2 },
      quarterTurns: 1,
      straightenDeg: 90,
      flipH: true,
      flipV: true,
    })
    expect(next.cover.front.crop).toEqual({
      zoom: MAX_CROP_ZOOM,
      center: { x: 0, y: 1 },
      quarterTurns: 1,
      straightenDeg: 45,
      flipH: true,
      flipV: true,
    })
    const low = setCoverCrop(withCoverPhoto(), {
      zoom: 0.2,
      center: { x: 0.5, y: 0.5 },
      straightenDeg: -90,
      flipH: false,
    })
    expect(low.cover.front.crop).toEqual({
      zoom: 1,
      center: { x: 0.5, y: 0.5 },
      straightenDeg: -45,
    })
  })

  it('turns in quarter steps: four turns are none, one back is three', () => {
    const book = withCoverPhoto()
    let turned = book
    const turns: (number | undefined)[] = []
    for (let step = 1; step <= 4; step += 1) {
      turned = setCoverCrop(turned, { ...CROP, quarterTurns: step })
      turns.push(turned.cover.front.crop?.quarterTurns)
    }
    expect(turns).toEqual([1, 2, 3, undefined])
    const back = setCoverCrop(book, { ...CROP, quarterTurns: -1 })
    expect(back.cover.front.crop?.quarterTurns).toBe(3)
  })

  it('returns the same book with no photo or the same crop', () => {
    const empty = makeBook()
    expect(setCoverCrop(empty, CROP)).toBe(empty)
    const book = setCoverCrop(withCoverPhoto(), {
      ...CROP,
      quarterTurns: 2,
      straightenDeg: 3,
      flipH: true,
      flipV: true,
    })
    expect(
      setCoverCrop(book, {
        ...CROP,
        quarterTurns: 2,
        straightenDeg: 3,
        flipH: true,
        flipV: true,
      }),
    ).toBe(book)
  })

  it('a change in any one field is a new crop', () => {
    const book = setCoverCrop(withCoverPhoto(), CROP)
    const changes = [
      { zoom: 2 },
      { center: { x: 0.3, y: 0.75 } },
      { center: { x: 0.25, y: 0.7 } },
      { quarterTurns: 1 },
      { straightenDeg: 1 },
      { flipH: true },
      { flipV: true },
    ]
    for (const change of changes) {
      expect(setCoverCrop(book, { ...CROP, ...change })).not.toBe(book)
    }
  })
})

describe('removeCoverPhoto', () => {
  it('clears the photo and its crop and keeps the text', () => {
    const book = setCoverCrop(withCoverPhoto(), CROP)
    const next = removeCoverPhoto(book)
    expect(next.cover.front).toEqual({ text: book.cover.front.text })
    expect(next.cover.spine).toBe(book.cover.spine)
    expect(next.cover.style).toBe(book.cover.style)
    expect(checkBookInvariants(next).ok).toBe(true)
  })

  it('returns the same book when the front has no photo', () => {
    const book = makeBook()
    expect(removeCoverPhoto(book)).toBe(book)
  })

  it('a photo saved with no crop is cropped and removed', () => {
    const book = withCoverPhoto()
    const bare: Book = {
      ...book,
      cover: { ...book.cover, front: { text: 'T', assetId: 'a1' } },
    }
    expect(setCoverCrop(bare, CROP).cover.front.crop).toEqual(CROP)
    expect(removeCoverPhoto(bare).cover.front).toEqual({ text: 'T' })
  })

  it('clears a crop left without a photo', () => {
    const book = withCoverPhoto()
    const stray: Book = {
      ...book,
      cover: { ...book.cover, front: { text: 'T', crop: CROP } },
    }
    expect(removeCoverPhoto(stray).cover.front).toEqual({ text: 'T' })
  })
})

describe('setEndpaperCrop', () => {
  it('crops only the named side when the sides differ', () => {
    const book = withEndpapers(false)
    const next = setEndpaperCrop(book, 'back', CROP)
    expect(next.endpapers.back).toEqual({ assetId: 'a1', crop: CROP })
    expect(next.endpapers.front).toBe(book.endpapers.front)
  })

  it('crops both sides when they are the same', () => {
    const next = setEndpaperCrop(withEndpapers(true), 'front', CROP)
    expect(next.endpapers.front.crop).toEqual(CROP)
    expect(next.endpapers.back.crop).toEqual(CROP)
  })

  it('leaves a side with no photo, and an equal crop, as it is', () => {
    const empty = makeBook()
    expect(setEndpaperCrop(empty, 'front', CROP)).toBe(empty)
    const book = setEndpaperCrop(withEndpapers(false), 'front', CROP)
    expect(setEndpaperCrop(book, 'front', CROP)).toBe(book)
  })

  it('normalises the crop as the cover does', () => {
    const next = setEndpaperCrop(withEndpapers(false), 'front', {
      zoom: 0,
      center: { x: 2, y: -2 },
      quarterTurns: 5,
    })
    expect(next.endpapers.front.crop).toEqual({
      zoom: 1,
      center: { x: 1, y: 0 },
      quarterTurns: 1,
    })
  })
})

describe('applyBookOp routes the cover photo ops', () => {
  it('crop, endpaper crop and remove', () => {
    const book = withEndpapers(false)
    const photo = setCoverPhoto(book, 'a1')
    const cropped = applyBookOp(photo, {
      type: 'setCoverCrop',
      crop: CROP,
      gesture: 'g1',
    })
    expect(cropped.cover.front.crop).toEqual(CROP)
    const paper = applyBookOp(cropped, {
      type: 'setEndpaperCrop',
      side: 'back',
      crop: CROP,
      turn: true,
    })
    expect(paper.endpapers.back.crop).toEqual(CROP)
    const removed = applyBookOp(paper, { type: 'removeCoverPhoto' })
    expect(removed.cover.front).not.toHaveProperty('assetId')
    expect(removed.endpapers).toBe(paper.endpapers)
  })
})
