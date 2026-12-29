import { describe, expect, it } from 'vitest'
import {
  fillBookStatus,
  leftInFilmstripStatus,
  openedStatus,
  restoredStatus,
  STATUS_FRAME_DRAG,
} from '../../../editor/editorStatus'
import { statusParts, tableStatus, trayWords } from './status'

describe('trayWords', () => {
  it('the filmstrip reads the tray, in either case', () => {
    expect(trayWords(leftInFilmstripStatus(2))).toBe(
      '2 photos left in the tray',
    )
    expect(trayWords('Filmstrip sorted')).toBe('Tray sorted')
    expect(trayWords('Photo unplaced')).toBe('Photo unplaced')
  })
})

describe('statusParts', () => {
  it('marks each measure as the live value', () => {
    expect(statusParts('Vertical guide at 62.6 mm on the left page')).toEqual([
      { text: 'Vertical guide at ', live: false },
      { text: '62.6 mm', live: true },
      { text: ' on the left page', live: false },
    ])
    expect(statusParts('Horizontal guide at -4 mm')).toEqual([
      { text: 'Horizontal guide at ', live: false },
      { text: '-4 mm', live: true },
    ])
    expect(statusParts('Copied frame')).toEqual([
      { text: 'Copied frame', live: false },
    ])
  })

  it('keeps the sign inside the live value, U+2212 or ASCII minus (M343)', () => {
    expect(statusParts('Horizontal guide at −41.1 mm')).toEqual([
      { text: 'Horizontal guide at ', live: false },
      { text: '−41.1 mm', live: true },
    ])
    expect(statusParts('Vertical guide at −8.5 mm on the left page')).toEqual([
      { text: 'Vertical guide at ', live: false },
      { text: '−8.5 mm', live: true },
      { text: ' on the left page', live: false },
    ])
    expect(statusParts('Vertical guide at -8.5 mm')).toEqual([
      { text: 'Vertical guide at ', live: false },
      { text: '-8.5 mm', live: true },
    ])
    expect(statusParts('Angle -15°')).toEqual([
      { text: 'Angle ', live: false },
      { text: '-15°', live: true },
    ])
    expect(statusParts('Horizontal guide at 41.1 mm')).toEqual([
      { text: 'Horizontal guide at ', live: false },
      { text: '41.1 mm', live: true },
    ])
  })

  it('a sentence without a value has no live part', () => {
    expect(statusParts('Copied frame')).toEqual([
      { text: 'Copied frame', live: false },
    ])
  })

  it("sets the copy's count in bold, only before ` copied` at the line's end (M340)", () => {
    expect(statusParts('1 frame copied')).toEqual([
      { text: '1 frame', live: true },
      { text: ' copied', live: false },
    ])
    expect(statusParts('12 frames copied')).toEqual([
      { text: '12 frames', live: true },
      { text: ' copied', live: false },
    ])
    expect(tableStatus('2 frames copied')).toBe('2 frames copied')
    for (const plain of [
      'Copied 2 frames',
      'x 2 frames copied',
      '2 frames copied!',
      '2 framesx copied',
    ]) {
      expect(statusParts(plain).some((part) => part.live)).toBe(false)
    }
  })
})

describe('tableStatus', () => {
  it('a sentence today’s pill shows stands on the line, in the tray’s words', () => {
    expect(tableStatus(STATUS_FRAME_DRAG)).toBe(
      'Drag onto another frame to swap, or onto the tray to take the photo back',
    )
    expect(tableStatus(fillBookStatus(3, 1, 2))).toBe(
      'Placed 3 photos · added 1 spread · 2 stay in the tray',
    )
    expect(tableStatus('Vertical guide at 62.6 mm')).toBe(
      'Vertical guide at 62.6 mm',
    )
  })

  it('a book opened with lost photos says so on the line; a plain open is announced only', () => {
    expect(tableStatus(restoredStatus(1))).toBe(
      'Book restored. 1 photo can’t be found; its place is empty',
    )
    expect(tableStatus(restoredStatus(3))).toBe(
      'Book restored. 3 photos can’t be found; their places are empty',
    )
    expect(tableStatus(restoredStatus(12))).toBe(
      'Book restored. 12 photos can’t be found; their places are empty',
    )
    expect(tableStatus(restoredStatus(0))).toBeNull()
    expect(tableStatus('x Book restored. 1 photo can’t be found')).toBeNull()
  })

  it('a book opened without its photo list says so on the line, in one sentence', () => {
    const line =
      'The photo list could not be read. Photos on your pages are safe.'
    expect(tableStatus(openedStatus(0, true))).toBe(line)
    // the lost list wins over the photos a damaged save lost: one line
    expect(tableStatus(openedStatus(2, true))).toBe(line)
    expect(openedStatus(2, false)).toBe(restoredStatus(2))
    expect(tableStatus(openedStatus(0, false))).toBeNull()
  })

  it('a turning angle stands on the line, its degrees the live value', () => {
    expect(tableStatus('Angle 6°')).toBe('Angle 6°')
    expect(tableStatus('Angle −15°')).toBe('Angle −15°')
    expect(tableStatus('Angle 6.5°')).toBeNull()
    expect(tableStatus('Angle 180°')).toBe('Angle 180°')
    expect(tableStatus('Angle 6')).toBeNull()
    expect(tableStatus('Angle x°')).toBeNull()
    expect(tableStatus('Angle 6° on')).toBeNull()
    expect(tableStatus('New Angle 6°')).toBeNull()
    expect(statusParts('Angle −15°')).toEqual([
      { text: 'Angle ', live: false },
      { text: '−15°', live: true },
    ])
    expect(statusParts('Angle 165° x 12.25 mm')).toEqual([
      { text: 'Angle ', live: false },
      { text: '165°', live: true },
      { text: ' x ', live: false },
      { text: '12.25 mm', live: true },
    ])
    expect(statusParts('Angle 7 x°, 3. mm')).toEqual([
      { text: 'Angle 7 x°, 3. mm', live: false },
    ])
  })

  it('the Frame tool’s size and the lock’s sentences stand on the line, the size and the key live', () => {
    expect(tableStatus('New frame 77 × 68.6 mm')).toBe('New frame 77 × 68.6 mm')
    expect(tableStatus('New frame 77 mm')).toBeNull()
    expect(tableStatus('New frame 5.5 × 12 mm')).toBe('New frame 5.5 × 12 mm')
    expect(tableStatus('New frame 12 × 5 mm')).toBe('New frame 12 × 5 mm')
    expect(tableStatus('New frame 5.x × 12 mm')).toBeNull()
    expect(tableStatus('New frame 5 × 1.x mm')).toBeNull()
    expect(tableStatus('New frame x × 12 mm')).toBeNull()
    expect(tableStatus('New frame 12 × x mm')).toBeNull()
    expect(tableStatus('New frame 12 × 5 mm.')).toBeNull()
    expect(tableStatus('A New frame 7 × 6 mm')).toBeNull()
    expect(tableStatus('The locked frame stays where it is')).toBe(
      'The locked frame stays where it is',
    )
    expect(tableStatus('This frame is locked. Ctrl L unlocks it')).toBe(
      'This frame is locked. Ctrl L unlocks it',
    )
    expect(tableStatus('These frames are locked. Ctrl L unlocks them')).toBe(
      'These frames are locked. Ctrl L unlocks them',
    )
    // P24b: a guide that does not move (the kit's note)
    expect(tableStatus('Guide locked')).toBe('Guide locked')
    expect(tableStatus('Guide locked now')).toBeNull()
    expect(tableStatus('This frame is locked.')).toBeNull()
    expect(tableStatus('Now: The locked frame stays where it is')).toBeNull()
    expect(tableStatus('The locked frame stays where it is now')).toBeNull()
    expect(statusParts('New frame 77 × 68.6 mm')).toEqual([
      { text: 'New frame ', live: false },
      { text: '77 × 68.6 mm', live: true },
    ])
    expect(statusParts('New frame 5.5 × 12 mm')).toEqual([
      { text: 'New frame ', live: false },
      { text: '5.5 × 12 mm', live: true },
    ])
    expect(statusParts('New frame 5.x × 12 mm')).toEqual([
      { text: 'New frame 5.x × ', live: false },
      { text: '12 mm', live: true },
    ])
    expect(statusParts('New frame 5 × 1.x mm')).toEqual([
      { text: 'New frame 5 × 1.x mm', live: false },
    ])
    expect(statusParts('This frame is locked. Ctrl L unlocks it')).toEqual([
      { text: 'This frame is locked. ', live: false },
      { text: 'Ctrl L', live: true },
      { text: ' unlocks it', live: false },
    ])
  })

  it('says the photo folder was not kept (import-relink-stall)', () => {
    expect(
      tableStatus(
        'Photos added; the folder will need to be added again after reload',
      ),
    ).toBe('Photos added; the folder will need to be added again after reload')
  })

  it('an announcement or nothing: no line', () => {
    expect(tableStatus('Book renamed')).toBeNull()
    expect(tableStatus('')).toBeNull()
  })
})
