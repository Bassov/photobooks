import { describe, expect, it } from 'vitest'
import { makeFrame } from '../../../../core/testing/fixtures'
import {
  kitAdjust,
  PHOTO_WORDS,
  photoOp,
  photoPpi,
  photoValues,
} from './photoEdit'

// Spec rd-prod-w3 §11 P28b: the Photo section's values of a frame, and the one op each control dispatches.

const target = { spreadId: 's1', frameId: 'f1' }
/** An engine crop about the middle (the polka tree's T3 keeps the key out of literals). */
function centred(scale: number, more: object = {}) {
  const zoom = scale
  return { zoom, center: { x: 0.5, y: 0.5 }, ...more }
}
const photo = makeFrame({
  id: 'f1',
  assetId: 'a',
  rect: { x: 0, y: 0, width: 100, height: 50 },
})

describe('photoValues', () => {
  it('reads an untouched photo as Fill, 100 %, level, no adjustments', () => {
    expect(photoValues(photo)).toEqual({
      fit: 'fill',
      percent: 100,
      straighten: 0,
      adjust: { Brightness: 0, Contrast: 0, Saturation: 0 },
    })
  })

  it("reads the frame's fit, zoom, straighten and adjustments", () => {
    const frame = {
      ...photo,
      fit: 'fit' as const,
      crop: centred(1.4, { straightenDeg: -3.5 }),
      adjust: { brightness: 12, contrast: 0, saturation: -8 },
    }
    expect(photoValues(frame)).toEqual({
      fit: 'fit',
      percent: 140,
      straighten: -3.5,
      adjust: { Brightness: 12, Contrast: 0, Saturation: -8 },
    })
  })

  it('maps the engine adjust to the kit names', () => {
    expect(kitAdjust({ brightness: 1, contrast: 2, saturation: 3 })).toEqual({
      Brightness: 1,
      Contrast: 2,
      Saturation: 3,
    })
  })
})

describe('photoPpi', () => {
  it('is unknown without the file size', () => {
    expect(photoPpi(photo, 2, undefined)).toBeNull()
  })

  it("is the file's pixels across the frame's printed width", () => {
    // 2000 px across 100 mm (3.937 in) at Fill of a 2:1 photo in a 2:1 frame
    expect(photoPpi(photo, 2, { widthPx: 2000, heightPx: 1000 })).toBe(508)
  })

  it('counts the zoomed window and the turned side', () => {
    const zoomed = { ...photo, crop: centred(2) }
    expect(photoPpi(zoomed, 2, { widthPx: 2000, heightPx: 1000 })).toBe(254)
    const turned = {
      ...photo,
      rect: { x: 0, y: 0, width: 50, height: 100 },
      crop: centred(1, { quarterTurns: 1 }),
    }
    expect(photoPpi(turned, 2, { widthPx: 2000, heightPx: 1000 })).toBe(508)
  })
})

describe('photoOp', () => {
  it('does nothing on an empty frame', () => {
    expect(
      photoOp({ kind: 'reset' }, target, makeFrame({ id: 'f1' }), 1),
    ).toBeNull()
  })

  it('Fill / Fit sets the fit', () => {
    expect(photoOp({ kind: 'fit', fit: 'fit' }, target, photo, 2)).toEqual({
      type: 'setFit',
      ...target,
      fit: 'fit',
    })
  })

  it('Reset crop resets the crop', () => {
    expect(photoOp({ kind: 'reset' }, target, photo, 2)).toEqual({
      type: 'resetCrop',
      ...target,
    })
  })

  it('Adjust patches the three numbers; all at 0 clears them', () => {
    expect(
      photoOp(
        {
          kind: 'adjust',
          adjust: { Brightness: 12, Contrast: 0, Saturation: -8 },
        },
        target,
        photo,
        2,
      ),
    ).toEqual({
      type: 'setFrameAdjust',
      ...target,
      patch: { brightness: 12, contrast: 0, saturation: -8 },
    })
    expect(
      photoOp(
        {
          kind: 'adjust',
          adjust: { Brightness: 0, Contrast: 0, Saturation: 0 },
        },
        target,
        photo,
        2,
      ),
    ).toEqual({ type: 'setFrameAdjust', ...target, patch: null })
  })

  it('Zoom sets the crop zoom about the same centre', () => {
    expect(
      photoOp({ kind: 'enlarge', percent: 150 }, target, photo, 2),
    ).toEqual({
      type: 'setCrop',
      ...target,
      crop: centred(1.5),
    })
  })

  it('Straighten sets the angle, held to ±45', () => {
    const op = photoOp({ kind: 'straighten', deg: 60 }, target, photo, 2)
    expect(op).toMatchObject({
      type: 'setCrop',
      crop: { straightenDeg: 45 },
    })
  })

  it('Rotate turns a quarter either way', () => {
    expect(photoOp({ kind: 'turn', by: 1 }, target, photo, 2)).toMatchObject({
      crop: { quarterTurns: 1 },
    })
    expect(photoOp({ kind: 'turn', by: -1 }, target, photo, 2)).toMatchObject({
      crop: { quarterTurns: 3 },
    })
  })

  it("Flip toggles the engine's own mirror flags", () => {
    expect(photoOp({ kind: 'flip', axis: 'h' }, target, photo, 2)).toEqual({
      type: 'setCrop',
      ...target,
      crop: centred(1, { flipH: true }),
    })
    expect(photoOp({ kind: 'flip', axis: 'v' }, target, photo, 2)).toEqual({
      type: 'setCrop',
      ...target,
      crop: centred(1, { flipV: true }),
    })
    const flipped = {
      ...photo,
      crop: centred(1, { flipH: true, flipV: true }),
    }
    expect(
      photoOp({ kind: 'flip', axis: 'h' }, target, flipped, 2),
    ).toMatchObject({ crop: { flipH: false, flipV: true } })
    expect(
      photoOp({ kind: 'flip', axis: 'v' }, target, flipped, 2),
    ).toMatchObject({ crop: { flipH: true, flipV: false } })
  })

  it('names every change', () => {
    expect(PHOTO_WORDS).toEqual({
      fit: 'Change fit',
      enlarge: 'Zoom photo',
      straighten: 'Straighten photo',
      turn: 'Rotate photo',
      flip: 'Flip photo',
      adjust: 'Adjust photo',
      reset: 'Reset crop',
    })
  })
})
