import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  copiedFramesStatus,
  framesCopiedStatus,
  emptyPastedFramesStatus,
  fillBookStatus,
  flashEditorStatus,
  getEditorStatus,
  getEditorStatusLine,
  guideStatus,
  isStatusPillVisible,
  holdEditorStatus,
  releaseEditorStatus,
  STATUS_FRAME_DRAG,
  STATUS_OUT_MS,
  setEditorStatus,
  statusOutlastsSave,
  subscribeEditorStatus,
  unplacedFromSpreadStatus,
} from './editorStatus'

describe('editorStatus', () => {
  afterEach(() => {
    setEditorStatus('')
  })

  it('notifies subscribers until they unsubscribe and ignores the same text', () => {
    let calls = 0
    const unsubscribe = subscribeEditorStatus(() => {
      calls += 1
    })
    setEditorStatus('Photos swapped')
    setEditorStatus('Photos swapped')
    expect(calls).toBe(1)
    expect(getEditorStatus()).toBe('Photos swapped')
    unsubscribe()
    setEditorStatus('Photo moved')
    expect(calls).toBe(1)
    expect(getEditorStatus()).toBe('Photo moved')
  })

  it.each([
    [1, '1 photo was unplaced from the spread'],
    [3, '3 photos were unplaced from the spread'],
  ])('states %i unplaced photos as %s', (count, sentence) => {
    expect(unplacedFromSpreadStatus(count)).toBe(sentence)
  })

  const twoPages = { pages: 2, pageWidthMm: 210 } as const

  it.each([
    [0, 'Vertical guide at 0 mm (left page)'],
    [-3, 'Vertical guide at -3 mm (left page)'],
    [105.5, 'Vertical guide at 105.5 mm (left page)'],
    // The spine and the right edge read as a full page, kit rounding.
    [210, 'Vertical guide at 210 mm (right page)'],
    [315.3, 'Vertical guide at 105.3 mm (right page)'],
    [420, 'Vertical guide at 210 mm (right page)'],
  ])(
    'reads a vertical guide at %f mm of a two-page spread as %s',
    (mm, text) => {
      expect(guideStatus('vertical', mm, twoPages)).toBe(text)
    },
  )

  it('reads a single page in its own mm with its side, none without one', () => {
    expect(guideStatus('vertical', 42.5, { pages: 1, side: 'right' })).toBe(
      'Vertical guide at 42.5 mm (right page)',
    )
    expect(guideStatus('vertical', 42.5, { pages: 1, side: 'left' })).toBe(
      'Vertical guide at 42.5 mm (left page)',
    )
    expect(guideStatus('vertical', 42.5, { pages: 1, side: null })).toBe(
      'Vertical guide at 42.5 mm',
    )
  })

  it('reads a horizontal guide in mm from the top, no page', () => {
    expect(guideStatus('horizontal', 300.2, twoPages)).toBe(
      'Horizontal guide at 300.2 mm',
    )
  })

  it('paints the frame drag hint and guide statuses as the pill, nothing else', () => {
    expect(isStatusPillVisible(STATUS_FRAME_DRAG)).toBe(true)
    expect(isStatusPillVisible('Vertical guide at 5 mm (left page)')).toBe(true)
    expect(isStatusPillVisible('Horizontal guide at 5 mm')).toBe(true)
    expect(isStatusPillVisible('Photos swapped')).toBe(false)
    // Placed badge cycle (placed-badge B2); one place stays a live region.
    expect(isStatusPillVisible('Placed 10 of 12 · Pages 2–3')).toBe(true)
    expect(isStatusPillVisible('Placed on Pages 2–3')).toBe(false)
    expect(isStatusPillVisible('xPlaced 1 of 2 · Page 1')).toBe(false)
    expect(isStatusPillVisible('Placed a of 2 · Page 1')).toBe(false)
    expect(isStatusPillVisible('Placed 1 of b · Page 1')).toBe(false)
    expect(isStatusPillVisible('Moved: Vertical guide at 5 mm')).toBe(false)
    expect(isStatusPillVisible('')).toBe(false)
    for (const status of [
      copiedFramesStatus(1),
      copiedFramesStatus(3),
      emptyPastedFramesStatus(1),
      emptyPastedFramesStatus(2),
    ]) {
      expect(isStatusPillVisible(status)).toBe(true)
      expect(isStatusPillVisible(`${status}.`)).toBe(false)
      expect(isStatusPillVisible(`x ${status}`)).toBe(false)
    }
    for (const status of [
      'Copied 12 frames',
      "12 photos aren't in this book, so their frames are empty",
    ]) {
      expect(isStatusPillVisible(status)).toBe(true)
    }
    for (const status of [
      'Copied frames',
      'Copied x frames',
      'Copied 2 frame',
      "photos aren't in this book, so their frames are empty",
      "x photos aren't in this book, so their frames are empty",
      "2 photos aren't in this book",
    ]) {
      expect(isStatusPillVisible(status)).toBe(false)
    }
  })

  it('words the Fill book status and paints it as a pill', () => {
    expect(fillBookStatus(12, 4, 0)).toBe('Placed 12 photos · added 4 spreads')
    expect(fillBookStatus(1, 0, 0)).toBe('Placed 1 photo')
    expect(fillBookStatus(3, 1, 1)).toBe(
      'Placed 3 photos · added 1 spread · 1 stays in the filmstrip',
    )
    expect(fillBookStatus(2, 0, 5)).toBe(
      'Placed 2 photos · 5 stay in the filmstrip',
    )
    for (const status of [
      'Placed 1 photo',
      'Placed 12 photos',
      'Placed 2 photos · added 1 spread',
    ]) {
      expect(isStatusPillVisible(status)).toBe(true)
    }
    for (const status of [
      'Placed photos',
      'xPlaced 1 photo',
      'Placed 1 photo.',
    ]) {
      expect(isStatusPillVisible(status)).toBe(false)
    }
  })

  it('words the frame clipboard statuses as the kit', () => {
    expect(copiedFramesStatus(1)).toBe('Copied frame')
    expect(copiedFramesStatus(2)).toBe('Copied 2 frames')
    // Polka's words (M340) beside the old editor's, on the line too
    expect(framesCopiedStatus(1)).toBe('1 frame copied')
    expect(framesCopiedStatus(2)).toBe('2 frames copied')
    for (const shown of [
      '1 frame copied',
      '2 frames copied',
      '12 frames copied',
    ])
      expect(isStatusPillVisible(shown)).toBe(true)
    for (const not of [
      '2 frames copied ',
      'x 2 frames copied',
      'a frames copied',
      '2 frame copied!',
    ])
      expect(isStatusPillVisible(not)).toBe(false)
    expect(emptyPastedFramesStatus(1)).toBe(
      "1 photo isn't in this book, so its frame is empty",
    )
    expect(emptyPastedFramesStatus(3)).toBe(
      "3 photos aren't in this book, so their frames are empty",
    )
  })

  it('starts with an empty, standing line', async () => {
    vi.resetModules()
    const fresh = await import('./editorStatus')
    expect(fresh.getEditorStatusLine()).toEqual({
      text: '',
      out: false,
      id: 0,
    })
  })

  it('flashes a status and clears it only while it is still shown', () => {
    vi.useFakeTimers()
    const notified = vi.fn()
    const stop = subscribeEditorStatus(notified)
    try {
      flashEditorStatus('Copied frame', 100)
      vi.advanceTimersByTime(99)
      expect(getEditorStatus()).toBe('Copied frame')
      const { id } = getEditorStatusLine()
      expect(getEditorStatusLine().out).toBe(false)
      vi.advanceTimersByTime(1)
      expect(getEditorStatusLine()).toEqual({
        text: 'Copied frame',
        out: true,
        id,
      })
      // the status is gone on time; only the line still paints it, fading
      expect(getEditorStatus()).toBe('')
      vi.advanceTimersByTime(STATUS_OUT_MS - 1)
      expect(getEditorStatusLine().text).toBe('Copied frame')
      expect(notified).toHaveBeenCalledTimes(2)
      vi.advanceTimersByTime(1)
      expect(notified).toHaveBeenCalledTimes(3)
      expect(getEditorStatusLine()).toEqual({
        text: '',
        out: false,
        id: id + 1,
      })
      flashEditorStatus('Copied frame', 100)
      setEditorStatus('Photo moved')
      vi.advanceTimersByTime(100 + STATUS_OUT_MS)
      expect(getEditorStatus()).toBe('Photo moved')
      expect(getEditorStatusLine().out).toBe(false)
    } finally {
      stop()
      vi.useRealTimers()
    }
  })

  it('a new sentence replaces a fading one at once, whole, under a new id', () => {
    vi.useFakeTimers()
    try {
      const notified = vi.fn()
      const stop = subscribeEditorStatus(notified)
      flashEditorStatus('Guide locked', 100)
      vi.advanceTimersByTime(100)
      const fading = getEditorStatusLine()
      expect(fading).toMatchObject({ text: 'Guide locked', out: true })
      expect(notified).toHaveBeenCalledTimes(2)
      // a status set to nothing during the fade lets it run
      setEditorStatus('')
      expect(getEditorStatusLine()).toBe(fading)
      flashEditorStatus('Guide locked', 100)
      expect(getEditorStatusLine()).toEqual({
        text: 'Guide locked',
        out: false,
        id: fading.id + 1,
      })
      // the sentence said again stands its whole time again
      vi.advanceTimersByTime(99)
      expect(getEditorStatusLine().out).toBe(false)
      vi.advanceTimersByTime(1)
      expect(getEditorStatusLine().out).toBe(true)
      setEditorStatus('Photo moved')
      expect(getEditorStatusLine()).toEqual({
        text: 'Photo moved',
        out: false,
        id: fading.id + 2,
      })
      vi.advanceTimersByTime(STATUS_OUT_MS)
      expect(getEditorStatus()).toBe('Photo moved')
      // a standing sentence changes in place (same id)
      setEditorStatus('Photos swapped')
      expect(getEditorStatusLine().id).toBe(fading.id + 2)
      stop()
    } finally {
      vi.useRealTimers()
    }
  })

  it('a pill status or a flashed sentence in its time outlasts a background save', () => {
    vi.useFakeTimers()
    try {
      setEditorStatus('Photo moved')
      expect(statusOutlastsSave()).toBe(false)
      setEditorStatus(STATUS_FRAME_DRAG)
      expect(statusOutlastsSave()).toBe(true)
      flashEditorStatus('Guide locked', 100)
      expect(statusOutlastsSave()).toBe(true)
      vi.advanceTimersByTime(100)
      // its time up, it fades: the fade outlasts a save too, then nothing does
      expect(statusOutlastsSave()).toBe(true)
      vi.advanceTimersByTime(STATUS_OUT_MS)
      expect(statusOutlastsSave()).toBe(false)
      flashEditorStatus('Guide locked', 100)
      setEditorStatus('Photo moved')
      expect(statusOutlastsSave()).toBe(false)
      // a gesture's held sentence (M345) stands through a save until it is let go or replaced
      holdEditorStatus('Angle 6°')
      expect(statusOutlastsSave()).toBe(true)
      holdEditorStatus('Angle 7°')
      expect(statusOutlastsSave()).toBe(true)
      setEditorStatus('Photo moved')
      expect(statusOutlastsSave()).toBe(false)
      setEditorStatus('Angle 7°')
      expect(statusOutlastsSave()).toBe(false)
      holdEditorStatus('New frame 30 × 20 mm')
      releaseEditorStatus()
      vi.advanceTimersByTime(STATUS_OUT_MS)
      setEditorStatus('New frame 30 × 20 mm')
      expect(statusOutlastsSave()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it("a gesture's sentence let go leaves with the fade; a new one replaces it at once; nothing standing, nothing happens", () => {
    vi.useFakeTimers()
    try {
      const notified = vi.fn()
      const stop = subscribeEditorStatus(notified)
      releaseEditorStatus()
      expect(notified).not.toHaveBeenCalled()
      setEditorStatus('Angle 6°')
      const { id } = getEditorStatusLine()
      releaseEditorStatus()
      expect(getEditorStatus()).toBe('')
      expect(getEditorStatusLine()).toEqual({ text: 'Angle 6°', out: true, id })
      // a background save landing in the fade leaves it to end (M345)
      expect(statusOutlastsSave()).toBe(true)
      vi.advanceTimersByTime(STATUS_OUT_MS - 1)
      expect(getEditorStatusLine().out).toBe(true)
      vi.advanceTimersByTime(1)
      expect(statusOutlastsSave()).toBe(false)
      expect(getEditorStatusLine()).toEqual({
        text: '',
        out: false,
        id: id + 1,
      })

      // a new gesture's sentence during the fade: whole at once, a new line; the old fade's end leaves it
      setEditorStatus('Angle 7°')
      releaseEditorStatus()
      setEditorStatus('New frame 30 × 20 mm')
      expect(getEditorStatusLine()).toEqual({
        text: 'New frame 30 × 20 mm',
        out: false,
        id: id + 2,
      })
      vi.advanceTimersByTime(STATUS_OUT_MS)
      expect(getEditorStatus()).toBe('New frame 30 × 20 mm')

      // a flashed sentence let go early fades now, and its own time no longer clears what comes next
      flashEditorStatus('Guide locked', 1000)
      releaseEditorStatus()
      expect(getEditorStatusLine()).toMatchObject({
        text: 'Guide locked',
        out: true,
      })
      vi.advanceTimersByTime(STATUS_OUT_MS)
      setEditorStatus('Angle 8°')
      vi.advanceTimersByTime(1000)
      expect(getEditorStatusLine()).toMatchObject({
        text: 'Angle 8°',
        out: false,
      })
      stop()
    } finally {
      vi.useRealTimers()
    }
  })

  it('under reduced motion a sentence let go goes at once, no fade', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }))
    try {
      setEditorStatus('Angle 6°')
      releaseEditorStatus()
      expect(getEditorStatusLine()).toMatchObject({ text: '', out: false })
    } finally {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })

  it('under reduced motion a flashed sentence goes at once, no fade', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }))
    try {
      flashEditorStatus('Guide locked', 100)
      vi.advanceTimersByTime(100)
      expect(getEditorStatusLine()).toMatchObject({ text: '', out: false })
    } finally {
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })
})
