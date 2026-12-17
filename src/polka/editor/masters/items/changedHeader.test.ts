import { afterEach, describe, expect, it } from 'vitest'
import { resetBookStore } from '../../../../editor/bookStore'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import type { Panel } from '../../design/panelModel'
import { choose } from '../../design/select/usePress'
import { open, resetView } from '../../state/view'
import { changedHeader, changedHeaderOf } from './changedHeader'
import { masterBook, run } from './testing/itemsBook'

const copied = () =>
  run(
    masterBook(),
    {
      type: 'overrideParentFrame',
      spreadId: 's2',
      parentFrameId: 'head',
      id: 'c1',
    },
    {
      type: 'overrideParentFrame',
      spreadId: 's2',
      parentFrameId: 'note',
      id: 'c2',
    },
  )

const PANEL: Panel = {
  kind: 'spread',
  header: { icon: 'frame', title: 'Pages 2–3', sub: 'No frames' },
}

afterEach(() => {
  resetFrameSelection()
  resetView()
})

describe('changedHeader', () => {
  it('names the page the copy stands on and its master', () => {
    expect(changedHeader(copied(), 's2', 'c1')).toBe(
      'Page 3, changed from master A',
    )
    expect(changedHeader(copied(), 's2', 'c2')).toBe(
      'Page 2, changed from master A',
    )
  })

  it('none for a master’s own item, an own frame, or a spread with no master', () => {
    expect(changedHeader(copied(), 's2', 'parent-1-pn-r')).toBeNull()
    expect(changedHeader(copied(), 's2', 'own')).toBeNull()
    expect(changedHeader(copied(), 'nope', 'c1')).toBeNull()
  })
})

describe('changedHeaderOf', () => {
  it('with one copy picked the panel’s second line names the master; else the panel’s own header', () => {
    resetBookStore({
      book: copied(),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    open('s2')
    expect(changedHeaderOf(PANEL)).toBe(PANEL.header)
    choose('s2', ['c1'])
    expect(changedHeaderOf(PANEL)).toEqual({
      ...PANEL.header,
      sub: 'Page 3, changed from master A',
    })
    choose('s2', ['c1', 'c2'])
    expect(changedHeaderOf(PANEL)).toBe(PANEL.header)
    choose('s2', ['parent-1-pn-l'])
    expect(changedHeaderOf(PANEL)).toBe(PANEL.header)
    // no spread open: the picked copy's spread
    resetView()
    choose('s2', ['c2'])
    expect(changedHeaderOf(PANEL).sub).toBe('Page 2, changed from master A')
    resetFrameSelection()
    expect(changedHeaderOf(PANEL)).toBe(PANEL.header)
  })
})
