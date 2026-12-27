import { describe, expect, it } from 'vitest'
import type { BookOp } from '../../../core'
import { isUndoableOp, opLabel } from '../../../editor/bookHistory'
import { STEP_WORDS, stepWord } from './stepWords'

type OpType = BookOp['type']

/** Whether today's history records `type` as a step. A step's facts may read
 *  the op's fields (and throw on a bare op); a non-step's never do. */
function isStep(type: OpType): boolean {
  try {
    return isUndoableOp({ type } as BookOp)
  } catch {
    return true
  }
}

const TYPES = Object.keys(STEP_WORDS) as OpType[]

describe('STEP_WORDS', () => {
  it('gives every undoable op type a word', () => {
    const missing = TYPES.filter(
      (type) => isStep(type) && !STEP_WORDS[type]?.trim(),
    )
    expect(missing).toEqual([])
  })

  it('gives no word to an op that is not a step', () => {
    const worded = TYPES.filter(
      (type) => !isStep(type) && STEP_WORDS[type] !== null,
    )
    expect(worded).toEqual([])
    expect(TYPES.filter((type) => !isStep(type))).toEqual([
      'addToGallery',
      'removeFromGallery',
      'removeManyFromGallery',
      'forgetRemovedPhotos',
      'refreshPrintProfile',
      'moveParentPhotosToSpreads',
    ])
  })

  it('takes the kit’s words where a kit scenario names the step', () => {
    expect(STEP_WORDS.setTitle).toBe('Rename the book')
    expect(STEP_WORDS.applyTemplate).toBe('Change the layout')
    expect(STEP_WORDS.applyCustomLayout).toBe('Change the layout')
  })

  it('cover-core ops have their words', () => {
    expect(STEP_WORDS.setCoverPhoto).toBe('Cover photo')
    expect(STEP_WORDS.setCoverCrop).toBe('Crop photo')
    expect(STEP_WORDS.removeCoverPhoto).toBe('Remove photo')
  })
})

describe('stepWord', () => {
  it('names today’s rename and layout steps with the kit’s words', () => {
    expect(stepWord(opLabel({ type: 'setTitle', title: 'Ruby' }))).toBe(
      'Rename the book',
    )
    expect(
      stepWord(
        opLabel({
          type: 'applyTemplate',
          spreadId: 's',
          templateId: 'contact-2x2',
        }),
      ),
    ).toBe('Change the layout')
    expect(stepWord(opLabel({ type: 'setPrintProfile', id: 'generic' }))).toBe(
      'Print shop',
    )
  })

  it('keeps every other label as today writes it', () => {
    expect(stepWord(opLabel({ type: 'swap' } as BookOp))).toBe('Swap photos')
    expect(stepWord('Delete 2 frames')).toBe('Delete 2 frames')
    expect(stepWord('Place 88 photos')).toBe('Place 88 photos')
  })

  it('stays null with nothing to undo or redo', () => {
    expect(stepWord(null)).toBeNull()
  })
})
