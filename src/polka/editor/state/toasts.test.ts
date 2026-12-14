import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearToasts, editorToasts, say, take } from './toasts'

afterEach(() => {
  clearToasts()
  vi.useRealTimers()
})

const standing = () =>
  editorToasts.visible.map(({ key, text, more, mark, action }) => ({
    key,
    text,
    more,
    mark,
    action: action?.label,
  }))

describe('editor toasts', () => {
  it('a new toast replaces the standing one', () => {
    say({ key: 'a', text: 'One' })
    say({ key: 'b', text: 'Two' })
    expect(standing()).toEqual([
      {
        key: 'b',
        text: 'Two',
        more: undefined,
        mark: undefined,
        action: undefined,
      },
    ])
  })

  it('the same key updates its words', () => {
    say({ key: 'a', text: 'One' })
    say({ key: 'a', text: 'One again' })
    expect(standing().map((t) => t.text)).toEqual(['One again'])
  })

  it('an Undo toast takes the step back when used', () => {
    const undo = vi.fn()
    say({ key: 'placed', text: 'Placed 3 photos', undo })
    expect(standing()[0]?.action).toBe('Undo')
    editorToasts.act('undo')
    expect(undo).toHaveBeenCalledOnce()
    expect(standing()).toEqual([])
  })

  it('a second Undo toast takes the first one’s place, in the same row', () => {
    say({ key: 'placed', text: 'Placed 3 photos', undo: vi.fn() })
    const first = editorToasts.visible[0]?.id
    say({ key: 'removed', text: 'Removed 2 photos', undo: vi.fn() })
    expect(editorToasts.visible).toHaveLength(1)
    expect(editorToasts.visible[0]).toMatchObject({
      key: 'undo',
      text: 'Removed 2 photos',
      replaces: first,
    })
  })

  it('carries a mark, a second line and an action with its own word', () => {
    const show = vi.fn()
    say({
      key: 'check',
      text: '2 pages need a look',
      more: 'Low resolution',
      mark: 'triangle',
      action: { label: 'Show', onAction: show },
    })
    expect(standing()).toEqual([
      {
        key: 'check',
        text: '2 pages need a look',
        more: 'Low resolution',
        mark: 'triangle',
        action: 'Show',
      },
    ])
    editorToasts.act('check')
    expect(show).toHaveBeenCalledOnce()
  })

  it('a toast with an action stays until taken away; one without leaves', () => {
    vi.useFakeTimers()
    say({
      key: 'k',
      text: 'Kept',
      action: { label: 'Show', onAction: vi.fn() },
    })
    vi.advanceTimersByTime(60_000)
    expect(standing().map((t) => t.key)).toEqual(['k'])
    take('k')
    expect(standing()).toEqual([])

    say({ key: 'tick', text: 'Saved', mark: 'tick' })
    vi.advanceTimersByTime(editorToasts.timeout)
    expect(standing()).toEqual([])
  })
})
