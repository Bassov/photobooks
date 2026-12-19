import { afterEach, describe, expect, it } from 'vitest'
import { clearToasts, editorToasts, say } from '../editor/state/toasts'
import { ToastQueue } from '../kit'
import { holdUnder, hushUnder } from './settingsHost'

const texts = (queue: ToastQueue) => queue.visible.map((t) => t.text)

const stops: (() => void)[] = []
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  clearToasts()
})

function hush(): () => void {
  const stop = hushUnder()
  stops.push(stop)
  return stop
}

function hold(queue: ToastQueue): () => void {
  const stop = holdUnder(queue)
  stops.push(stop)
  return stop
}

describe('the toasts under Settings (M341)', () => {
  it('the editor’s standing Undo toast leaves when Settings opens; one said meanwhile leaves as it comes', () => {
    let undone = 0
    say({
      key: 'spread-deleted',
      text: 'Spread deleted.',
      undo: () => {
        undone += 1
      },
    })

    const stop = hush()
    expect(texts(editorToasts)).toEqual([])
    say({ key: 'making', text: '91 photos from Thailand, summer 2026' })
    expect(texts(editorToasts)).toEqual([])
    expect(undone).toBe(0)

    stop()
    // after the return none comes back; a new one stands again
    expect(texts(editorToasts)).toEqual([])
    say({ key: 'making', text: 'Back' })
    expect(texts(editorToasts)).toEqual(['Back'])
  })

  it('a held queue empties, the waiting toasts too, and stays empty until Settings closes', () => {
    const queue = new ToastQueue({ max: 1 })
    hold(queue)
    queue.add({ text: 'One' })
    queue.add({ text: 'Two' })
    expect(queue.waitingCount).toBe(1)

    const stop = hush()
    expect(texts(queue)).toEqual([])
    expect(queue.waitingCount).toBe(0)
    queue.add({ text: 'Three' })
    expect(texts(queue)).toEqual([])

    stop()
    queue.add({ text: 'Four' })
    expect(texts(queue)).toEqual(['Four'])
  })

  it('a queue held while Settings is open empties at once; let go, it is left alone', () => {
    const queue = new ToastQueue()
    queue.add({ text: 'Standing' })
    hush()

    const letGo = hold(queue)
    expect(texts(queue)).toEqual([])
    queue.add({ text: 'Said' })
    expect(texts(queue)).toEqual([])

    letGo()
    queue.add({ text: 'Free' })
    expect(texts(queue)).toEqual(['Free'])
  })

  it('a queue let go is not emptied by the next opening', () => {
    const queue = new ToastQueue()
    hold(queue)()
    queue.add({ text: 'Standing' })

    hush()
    expect(texts(queue)).toEqual(['Standing'])
  })

  it('an earlier opening’s stop leaves the later opening on', () => {
    const queue = new ToastQueue()
    hold(queue)
    const first = hushUnder()
    hush()
    first()

    queue.add({ text: 'Said' })
    expect(texts(queue)).toEqual([])
    // a queue held now is still emptied: the later opening holds
    const late = new ToastQueue()
    late.add({ text: 'Late' })
    hold(late)
    expect(texts(late)).toEqual([])
  })
})
