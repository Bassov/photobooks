import { afterEach, describe, expect, it } from 'vitest'
import { forgetUiChoice, UI_CHOICE_KEY } from './forgetUiChoice'

describe('forgetUiChoice', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('removes a remembered choice and leaves other keys', () => {
    localStorage.setItem(UI_CHOICE_KEY, 'old')
    localStorage.setItem('photobooks.ui.scale.v1', '150')

    forgetUiChoice(() => window.localStorage)

    expect(localStorage.getItem(UI_CHOICE_KEY)).toBeNull()
    expect(localStorage.getItem('photobooks.ui.scale.v1')).toBe('150')
  })

  it('names the key the switch used', () => {
    expect(UI_CHOICE_KEY).toBe('photobooks.ui.tree.v1')
  })

  it('changes nothing when storage is blocked', () => {
    expect(() => {
      forgetUiChoice(() => {
        throw new Error('blocked')
      })
    }).not.toThrow()
    expect(() => {
      forgetUiChoice(() => ({
        removeItem: () => {
          throw new Error('blocked')
        },
      }))
    }).not.toThrow()
  })
})
