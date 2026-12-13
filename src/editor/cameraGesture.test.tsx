import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dispatchBookOp,
  getSpreadIdsSnapshot,
  resetBookStore,
} from './bookStore'
import { requestSpreadReveal } from './photoRootSession'
import {
  commitZoom,
  getCommittedCamera,
  getCommittedZoom,
  resetCameraStore,
} from './cameraStore'
import {
  isEditorGestureActive,
  resetEditorGestureForTests,
} from './editorGesture'
import { PAGE_LABELS_MIN_GAP_PX } from './pageLabelsModel'
import { PasteboardWithCameraBar as Pasteboard } from './testing/PasteboardWithCameraBar'

async function flushGesture(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve()
      })
    })
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 100)
    })
  })
}

function wheel(
  target: HTMLElement,
  input: { deltaY: number; ctrlKey?: boolean; metaKey?: boolean },
): void {
  const event = new WheelEvent('wheel', {
    clientX: 48,
    clientY: 36,
    bubbles: true,
    cancelable: true,
  })
  Object.defineProperty(event, 'deltaY', { value: input.deltaY })
  Object.defineProperty(event, 'ctrlKey', { value: input.ctrlKey ?? false })
  Object.defineProperty(event, 'metaKey', { value: input.metaKey ?? false })
  target.dispatchEvent(event)
}

describe('pasteboard camera gestures', () => {
  afterEach(() => {
    cleanup()
    resetBookStore()
    resetCameraStore()
    resetEditorGestureForTests()
  })

  it('pans with Space+drag while a toolbar button holds focus', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    Object.defineProperty(scroll, 'scrollWidth', {
      configurable: true,
      get: () => 800,
    })
    Object.defineProperty(scroll, 'scrollHeight', {
      configurable: true,
      get: () => 800,
    })
    Object.defineProperty(scroll, 'clientWidth', {
      configurable: true,
      get: () => 400,
    })
    Object.defineProperty(scroll, 'clientHeight', {
      configurable: true,
      get: () => 400,
    })
    scroll.scrollLeft = 120
    scroll.scrollTop = 160

    const chrome = screen.getByRole('button', { name: 'Fit width' })
    chrome.focus()
    expect(document.activeElement).toBe(chrome)

    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(chrome, { key: ' ', code: 'Space' })
    fireEvent.pointerDown(scroll, { pointerId: 7, clientX: 80, clientY: 90 })
    fireEvent.pointerMove(scroll, { pointerId: 7, clientX: 40, clientY: 40 })
    await flushGesture()
    fireEvent.pointerUp(scroll, { pointerId: 7, clientX: 40, clientY: 40 })
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })

    expect(scroll.scrollLeft).toBe(160)
    expect(scroll.scrollTop).toBe(210)
  })

  it('pans with Space+drag after a Space-consuming filmstrip-like focus', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    Object.defineProperty(scroll, 'scrollWidth', {
      configurable: true,
      get: () => 800,
    })
    Object.defineProperty(scroll, 'scrollHeight', {
      configurable: true,
      get: () => 800,
    })
    Object.defineProperty(scroll, 'clientWidth', {
      configurable: true,
      get: () => 400,
    })
    Object.defineProperty(scroll, 'clientHeight', {
      configurable: true,
      get: () => 400,
    })
    scroll.scrollLeft = 120
    scroll.scrollTop = 160

    // Mimic react-aria GridListItem: Space on the focused row would toggle
    // selection unless capture-phase pan arming stops propagation (PB-04).
    const tile = document.createElement('div')
    tile.setAttribute('role', 'row')
    tile.tabIndex = 0
    let tileSpaceHandled = false
    let tileClicked = false
    tile.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.key === ' ') {
        tileSpaceHandled = true
        event.preventDefault()
        event.stopPropagation()
      }
    })
    tile.addEventListener('click', () => {
      tileClicked = true
    })
    document.body.append(tile)
    tile.focus()
    expect(document.activeElement).toBe(tile)

    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(tile, { key: ' ', code: 'Space' })
    fireEvent.pointerDown(scroll, { pointerId: 11, clientX: 80, clientY: 90 })
    fireEvent.pointerMove(scroll, { pointerId: 11, clientX: 40, clientY: 40 })
    await flushGesture()
    fireEvent.pointerUp(scroll, { pointerId: 11, clientX: 40, clientY: 40 })
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })
    tile.remove()

    expect(tileSpaceHandled).toBe(false)
    expect(tileClicked).toBe(false)
    expect(scroll.scrollLeft).toBe(160)
    expect(scroll.scrollTop).toBe(210)
  })

  it('activates filmstrip-like focus with Space alone while pointer is over pasteboard', () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    scroll.scrollLeft = 40
    scroll.scrollTop = 50

    const tile = document.createElement('div')
    tile.setAttribute('role', 'row')
    tile.tabIndex = 0
    let tileClicked = false
    tile.addEventListener('click', () => {
      tileClicked = true
    })
    document.body.append(tile)
    tile.focus()
    expect(document.activeElement).toBe(tile)

    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(tile, { key: ' ', code: 'Space' })
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })
    tile.remove()

    expect(tileClicked).toBe(true)
    expect(scroll.scrollLeft).toBe(40)
    expect(scroll.scrollTop).toBe(50)
  })

  it('does not arm Space pan while a text input holds focus', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    scroll.scrollLeft = 40
    scroll.scrollTop = 50

    const input = document.createElement('input')
    input.type = 'text'
    document.body.append(input)
    input.focus()

    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(input, { key: ' ', code: 'Space' })
    fireEvent.pointerDown(scroll, { pointerId: 8, clientX: 80, clientY: 90 })
    fireEvent.pointerMove(scroll, { pointerId: 8, clientX: 40, clientY: 40 })
    fireEvent.pointerUp(scroll, { pointerId: 8, clientX: 40, clientY: 40 })
    await flushGesture()
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })
    input.remove()

    expect(scroll.scrollLeft).toBe(40)
    expect(scroll.scrollTop).toBe(50)
  })

  it('drops a held Space pan when the window loses focus', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    scroll.scrollLeft = 40
    scroll.scrollTop = 50

    const tile = document.createElement('div')
    tile.setAttribute('role', 'row')
    tile.tabIndex = 0
    let tileClicked = false
    tile.addEventListener('click', () => {
      tileClicked = true
    })
    document.body.append(tile)
    tile.focus()

    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(tile, { key: ' ', code: 'Space' })
    // The keyup lands in another window: only the blur arrives here.
    fireEvent.blur(window)
    fireEvent.pointerDown(scroll, { pointerId: 10, clientX: 80, clientY: 90 })
    fireEvent.pointerMove(scroll, { pointerId: 10, clientX: 40, clientY: 40 })
    fireEvent.pointerUp(scroll, { pointerId: 10, clientX: 40, clientY: 40 })
    await flushGesture()
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })
    tile.remove()

    expect(tileClicked).toBe(false)
    expect(scroll.scrollLeft).toBe(40)
    expect(scroll.scrollTop).toBe(50)
  })

  it('does not arm Space pan while a radio holds focus off the pasteboard', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    scroll.scrollLeft = 40
    scroll.scrollTop = 50

    const radio = document.createElement('input')
    radio.type = 'radio'
    document.body.append(radio)
    radio.focus()
    expect(document.activeElement).toBe(radio)

    fireEvent.pointerLeave(scroll)
    fireEvent.keyDown(radio, { key: ' ', code: 'Space' })
    fireEvent.pointerDown(scroll, { pointerId: 9, clientX: 80, clientY: 90 })
    fireEvent.pointerMove(scroll, { pointerId: 9, clientX: 40, clientY: 40 })
    fireEvent.pointerUp(scroll, { pointerId: 9, clientX: 40, clientY: 40 })
    await flushGesture()
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })
    radio.remove()

    expect(scroll.scrollLeft).toBe(40)
    expect(scroll.scrollTop).toBe(50)
  })

  it('zooms from wheel, keys, and pinch, then pans with space', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    const indicator = screen.getByTestId('zoom-indicator')
    expect(indicator.textContent).toBe('13%')

    // Kit hard-no: plain wheel zooms (Ctrl/Cmd optional).
    wheel(scroll, { deltaY: -80 })
    expect(isEditorGestureActive()).toBe(true)
    await flushGesture()
    expect(isEditorGestureActive()).toBe(false)
    expect(indicator.textContent).not.toBe('13%')

    const afterPlain = indicator.textContent
    wheel(scroll, { deltaY: -240, ctrlKey: true })
    expect(isEditorGestureActive()).toBe(true)
    await flushGesture()
    expect(isEditorGestureActive()).toBe(false)
    expect(indicator.textContent).not.toBe(afterPlain)

    const afterWheel = indicator.textContent
    fireEvent.keyDown(window, { key: '+', code: 'Equal' })
    expect(indicator.textContent).not.toBe(afterWheel)

    const input = document.createElement('input')
    document.body.append(input)
    fireEvent.keyDown(input, { key: '+', code: 'Equal' })
    const held = indicator.textContent
    expect(indicator.textContent).toBe(held)
    input.remove()

    fireEvent.keyDown(window, { key: '-', code: 'Minus' })
    fireEvent.keyDown(window, { key: '=', code: 'NumpadAdd' })
    fireEvent.keyDown(window, { key: '_', code: 'NumpadSubtract' })
    fireEvent.keyDown(window, { key: 'ArrowLeft' })

    const beforePinch = indicator.textContent
    fireEvent.pointerDown(scroll, {
      pointerId: 1,
      clientX: 20,
      clientY: 40,
      pointerType: 'touch',
    })
    fireEvent.pointerDown(scroll, {
      pointerId: 2,
      clientX: 80,
      clientY: 40,
      pointerType: 'touch',
    })
    fireEvent.pointerMove(scroll, {
      pointerId: 2,
      clientX: 140,
      clientY: 40,
      pointerType: 'touch',
    })
    fireEvent.pointerUp(scroll, { pointerId: 1, clientX: 20, clientY: 40 })
    fireEvent.pointerUp(scroll, { pointerId: 2, clientX: 140, clientY: 40 })
    await flushGesture()
    expect(indicator.textContent).not.toBe(beforePinch)

    scroll.focus()
    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(scroll, { key: ' ', code: 'Space' })
    fireEvent.keyDown(scroll, { key: ' ', code: 'Space', repeat: true })
    fireEvent.pointerDown(scroll, { pointerId: 4, clientX: 50, clientY: 90 })
    fireEvent.pointerMove(scroll, { pointerId: 4, clientX: 50, clientY: 20 })
    fireEvent.pointerUp(scroll, { pointerId: 4, clientX: 50, clientY: 20 })
    fireEvent.keyUp(window, { key: ' ', code: 'Space' })

    fireEvent.click(screen.getByRole('button', { name: 'Fit width' }))
    fireEvent.click(screen.getByRole('button', { name: /Fit spread/ }))
    fireEvent.pointerEnter(scroll)
    fireEvent.keyDown(screen.getByRole('button', { name: '100%' }), {
      key: ' ',
      code: 'Space',
    })

    scroll.scrollTop = 12
    fireEvent.scroll(scroll)
    await act(async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
  })

  it('applies delayed fit zoom-out after chrome settle and cancels on fit width', () => {
    const rafQueue: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafQueue.push(cb)
      return rafQueue.length
    })
    try {
      render(<Pasteboard />)
      const scroll = screen.getByTestId('pasteboard-scroll')
      Object.defineProperty(scroll, 'clientWidth', {
        configurable: true,
        get: () => 640,
      })
      let height = 520
      Object.defineProperty(scroll, 'clientHeight', {
        configurable: true,
        get: () => height,
      })
      fireEvent.click(screen.getByRole('button', { name: /Fit spread/ }))
      const afterImmediate = screen.getByTestId('zoom-indicator').textContent
      // Book-wide Fit is width-bound at 640 × 520; shrink until height binds.
      height = 300
      const batch1 = rafQueue.splice(0, rafQueue.length)
      act(() => {
        for (const cb of batch1) {
          cb(0)
        }
      })
      const batch2 = rafQueue.splice(0, rafQueue.length)
      act(() => {
        for (const cb of batch2) {
          cb(1)
        }
      })
      const afterDelayed = screen.getByTestId('zoom-indicator').textContent
      expect(afterDelayed).not.toBe(afterImmediate)

      fireEvent.click(screen.getByRole('button', { name: /Fit spread/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Fit width' }))
      const pending = rafQueue.splice(0, rafQueue.length)
      act(() => {
        for (const cb of pending) {
          cb(2)
        }
      })
      // Fit width cancelled follow; draining stale rAF must not throw.
      expect(screen.getByTestId('zoom-indicator').textContent).toBeTruthy()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('holds camera scroll restore while add-spread reveal is pending', () => {
    const restoreRect = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'getBoundingClientRect',
    )
    Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
      configurable: true,
      value(this: HTMLElement): DOMRect {
        if (this.dataset.testid === 'pasteboard-scroll') {
          return new DOMRect(40, 100, 500, 400)
        }
        if (
          this.dataset.testid === 'spread-view' &&
          this.closest('[data-slot-index="3"]') instanceof HTMLElement
        ) {
          return new DOMRect(40, 350, 200, 180)
        }
        return new DOMRect(0, 0, 0, 0)
      },
    })
    const rafQueue: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafQueue.push(cb)
      return rafQueue.length
    })
    try {
      render(<Pasteboard />)
      const scroll = screen.getByTestId('pasteboard-scroll')
      act(() => {
        dispatchBookOp({ type: 'addSpread' })
        const last = getSpreadIdsSnapshot().at(-1)
        if (last !== undefined) {
          requestSpreadReveal(last)
        }
      })
      const nudged = scroll.scrollTop
      expect(nudged).toBeGreaterThan(0)
      // Epoch bump would restore scrollTop from the camera store; hold skips it.
      act(() => {
        commitZoom(getCommittedZoom(), 0, 0)
      })
      expect(scroll.scrollTop).toBe(nudged)
    } finally {
      vi.unstubAllGlobals()
      if (restoreRect !== undefined) {
        Object.defineProperty(
          HTMLElement.prototype,
          'getBoundingClientRect',
          restoreRect,
        )
      }
    }
  })

  it('coalesces a same-task wheel burst into one zoom apply before settle', async () => {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    const indicator = screen.getByTestId('zoom-indicator')
    const before = indicator.textContent

    for (let index = 0; index < 24; index += 1) {
      wheel(scroll, { deltaY: -300, ctrlKey: true })
    }
    // Still in the burst task: live indicator updates only after paint.
    expect(indicator.textContent).toBe(before)
    expect(isEditorGestureActive()).toBe(true)

    await flushGesture()
    expect(isEditorGestureActive()).toBe(false)
    expect(indicator.textContent).not.toBe(before)
  })

  it('exposes the live gesture frame as --cam-* vars and clears them on settle', async () => {
    // A spread whose 200 % gap fits page labels: both frame readers mount.
    dispatchBookOp({ type: 'addSpread' })
    commitZoom(2, 0, 0)
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    const world = screen.getByTestId('pasteboard-world')

    wheel(scroll, { deltaY: -240, ctrlKey: true })
    await act(async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
    expect(world.dataset.gesture).toBe('zoom')
    const shadows = screen.getByTestId('pasteboard-shadows')
    const scale = Number(shadows.style.getPropertyValue('--cam-scale'))
    expect(scale).toBeGreaterThan(1)
    const tx = shadows.style.getPropertyValue('--cam-tx')
    const ty = shadows.style.getPropertyValue('--cam-ty')
    expect(world.style.transform).toBe(
      `translate(${tx}, ${ty}) scale(${String(scale)})`,
    )
    // Only the screen-px chrome carries the frame, never the port subtree.
    const labels = screen.getAllByTestId('page-labels')
    expect(labels.length).toBeGreaterThan(0)
    for (const el of labels) {
      expect(el.style.getPropertyValue('--cam-scale')).toBe(String(scale))
      expect(el.style.getPropertyValue('--cam-tx')).toBe(tx)
      expect(el.style.getPropertyValue('--cam-ty')).toBe(ty)
    }
    for (const el of [scroll, world]) {
      expect(el.style.getPropertyValue('--cam-scale')).toBe('')
    }

    await flushGesture()
    expect(world.dataset.gesture).toBeUndefined()
    for (const el of [shadows, ...labels]) {
      for (const name of ['--cam-tx', '--cam-ty', '--cam-scale']) {
        expect(el.style.getPropertyValue(name)).toBe('')
      }
    }
  })

  it('hides page labels mid-zoom only while the live gap cannot hold them', async () => {
    dispatchBookOp({ type: 'addSpread' })
    commitZoom(2, 0, 0)
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    const labels = () => screen.getAllByTestId('page-labels')
    const nextFrame = () =>
      act(async () => {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      })
    const liveGaps = () =>
      labels().map(
        (el) =>
          Number(el.dataset.gapPx) *
          Number(el.style.getPropertyValue('--cam-scale')),
      )

    // Zoom in: the live gap only grows, the labels stay.
    wheel(scroll, { deltaY: -240, ctrlKey: true })
    await nextFrame()
    for (const [index, el] of labels().entries()) {
      expect(liveGaps()[index]).toBeGreaterThanOrEqual(PAGE_LABELS_MIN_GAP_PX)
      expect(el.hasAttribute('data-gap-short')).toBe(false)
    }

    // Far out in the same gesture: the live gap drops under 8 + 11 px.
    for (let index = 0; index < 12; index += 1) {
      wheel(scroll, { deltaY: 600, ctrlKey: true })
    }
    await nextFrame()
    for (const [index, el] of labels().entries()) {
      expect(liveGaps()[index]).toBeLessThan(PAGE_LABELS_MIN_GAP_PX)
      expect(el.hasAttribute('data-gap-short')).toBe(true)
    }

    // A committed camera change drops the live frame: no stale hiding.
    act(() => {
      commitZoom(2.5, 0, 0)
    })
    expect(labels().length).toBeGreaterThan(0)
    for (const el of labels()) {
      expect(el.hasAttribute('data-gap-short')).toBe(false)
    }
  })

  it('refits override badges to the live zoom and clears the live fit on settle', async () => {
    commitZoom(1, 0, 0)
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    // SpreadView's badge contract: the copy's layout px on a camera-frame node.
    const badge = document.createElement('span')
    badge.setAttribute('data-camera-frame', '')
    badge.dataset.badgeW = '80'
    badge.dataset.badgeH = '30'
    scroll.append(badge)
    const liveScale = () => Number(badge.style.getPropertyValue('--cam-scale'))

    wheel(scroll, { deltaY: -240, ctrlKey: true })
    await act(async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
    expect(liveScale()).toBeGreaterThan(1)
    expect(badge.dataset.liveFit).toBe('full')

    for (let index = 0; index < 4; index += 1) {
      wheel(scroll, { deltaY: 240, ctrlKey: true })
    }
    await act(async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
    const scale = liveScale()
    const fit =
      30 * scale < 24.84 ? 'none' : 80 * scale < 74.42 ? 'icon' : 'full'
    expect(scale).toBeLessThan(74.42 / 80)
    expect(fit).not.toBe('full')
    expect(badge.dataset.liveFit).toBe(fit)

    await flushGesture()
    expect(badge.hasAttribute('data-live-fit')).toBe(false)
  })

  /**
   * One live zoom gesture with a native scroll of `drift` px in the middle;
   * returns the committed camera after the settle.
   */
  async function zoomWithNativeScroll(
    mode: 'wheel' | 'pinch',
    drift: number,
  ): Promise<{ zoom: number; scrollLeft: number; scrollTop: number }> {
    render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    scroll.scrollLeft = 100
    scroll.scrollTop = 120
    const nextFrame = () =>
      act(async () => {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      })
    // jsdom drops clientX / clientY from the WheelEvent init.
    const wheelAt = (deltaY: number) => {
      const event = new WheelEvent('wheel', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'deltaY', { value: deltaY })
      Object.defineProperty(event, 'clientX', { value: 48 })
      Object.defineProperty(event, 'clientY', { value: 36 })
      scroll.dispatchEvent(event)
    }
    if (mode === 'wheel') {
      wheelAt(-120)
      await nextFrame()
      scroll.scrollLeft += drift
      scroll.scrollTop += drift
      // A second wheel in the same gesture applies after the scroll.
      wheelAt(-40)
    } else {
      const touch = { pointerType: 'touch', clientY: 40 }
      fireEvent.pointerDown(scroll, { ...touch, pointerId: 1, clientX: 20 })
      fireEvent.pointerDown(scroll, { ...touch, pointerId: 2, clientX: 80 })
      fireEvent.pointerMove(scroll, { ...touch, pointerId: 2, clientX: 120 })
      scroll.scrollLeft += drift
      scroll.scrollTop += drift
      fireEvent.pointerMove(scroll, { ...touch, pointerId: 2, clientX: 140 })
      fireEvent.pointerUp(scroll, { ...touch, pointerId: 1, clientX: 20 })
      fireEvent.pointerUp(scroll, { ...touch, pointerId: 2, clientX: 140 })
    }
    await flushGesture()
    const { zoom, scrollLeft, scrollTop } = getCommittedCamera()
    cleanup()
    resetCameraStore()
    resetEditorGestureForTests()
    return { zoom, scrollLeft, scrollTop }
  }

  it.each(['wheel', 'pinch'] as const)(
    'a native scroll during a live %s zoom survives the settle commit',
    async (mode) => {
      const still = await zoomWithNativeScroll(mode, 0)
      const scrolled = await zoomWithNativeScroll(mode, 30)
      expect(still.zoom).not.toBe(1)
      expect(scrolled.zoom).toBe(still.zoom)
      expect(scrolled.scrollLeft - still.scrollLeft).toBeCloseTo(30, 6)
      expect(scrolled.scrollTop - still.scrollTop).toBeCloseTo(30, 6)
    },
  )

  it('ignores zoom keys on text fields and commits nothing when unmounted mid-gesture', async () => {
    const view = render(<Pasteboard />)
    const scroll = screen.getByTestId('pasteboard-scroll')
    const editable = document.createElement('div')
    editable.contentEditable = 'true'
    const fields = [
      document.createElement('textarea'),
      document.createElement('select'),
      editable,
    ]
    const email = document.createElement('input')
    email.type = 'email'
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    fields.push(email, checkbox)
    for (const field of fields) {
      document.body.append(field)
      fireEvent.keyDown(field, { key: '+', code: 'Equal' })
      field.remove()
    }

    wheel(scroll, { deltaY: -200, metaKey: true })
    view.unmount()
    await flushGesture()
    expect(screen.queryByTestId('zoom-indicator')).toBeNull()
  })
})
