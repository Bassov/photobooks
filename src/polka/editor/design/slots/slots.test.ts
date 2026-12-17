import { cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { registeredKeymap } from '../../../../editor/editorKeymap'
import {
  getFrameSelection,
  resetFrameSelection,
  setFrameSelection,
} from '../../../../editor/frameSelection'
import { open, pickFrame, resetView } from '../../state/view'
import { Crop } from './Crop'
import { Guides } from './Guides'
import { MasterItems } from './MasterItems'
import { Menu } from './Menu'
import { Select } from './Select'

// Spec rd-prod-w3 §4: each slot stands in with nothing until its item replaces the file. Rendered, never called
// bare: under Stryker the React Compiler may memoize them (useMemoCache needs a render).
describe("Design's stand-in slots", () => {
  afterEach(cleanup)

  it.each([
    ['Menu', Menu],
    ['Guides', Guides],
    ['Crop', Crop],
    ['MasterItems', MasterItems],
  ])('%s draws nothing', (_, Slot) => {
    const { container } = render(createElement(Slot))
    expect(container.childNodes).toHaveLength(0)
  })
})

// P23a replaced Select: it draws nothing, starts the picked frames as the view's pick and holds Select's keys.
describe('Select', () => {
  afterEach(() => {
    cleanup()
    resetFrameSelection()
    resetView()
  })

  it("draws nothing; a set left from before gives way to the view's pick; its keys live while it shows", () => {
    open('s1')
    setFrameSelection({ spreadId: 's1', frameIds: ['a', 'b'] })
    pickFrame('c')
    const { container, unmount } = render(
      createElement(Select, { spreadId: 's1' }),
    )
    expect(container.childElementCount).toBe(0)
    expect(getFrameSelection()).toEqual({ spreadId: 's1', frameIds: ['c'] })
    const ids = () => registeredKeymap().map((e) => e.id)
    expect(ids()).toContain('design-let-go')
    expect(ids()).toContain('design-nudge-arrowleft-shift')
    unmount()
    expect(ids()).not.toContain('design-let-go')
  })

  it('with no pick nothing stays picked', () => {
    open('s1')
    setFrameSelection({ spreadId: 's1', frameIds: ['a'] })
    pickFrame(null)
    render(createElement(Select, { spreadId: 's1' }))
    expect(getFrameSelection()).toBeNull()
  })
})
