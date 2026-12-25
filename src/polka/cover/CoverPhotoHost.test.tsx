import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Cover } from '../kitCover'
import { CoverPhotoHost } from './CoverPhotoHost'
import type { CoverPhoto } from './useCoverPhoto'

const zoom = 2
const CROP = { zoom, center: { x: 0.4, y: 0.5 } }

function photoOf(over: Partial<CoverPhoto> = {}): CoverPhoto {
  return {
    can: true,
    selected: false,
    missing: false,
    percent: 200,
    on: null,
    setOn: vi.fn(),
    select: vi.fn(),
    letGo: vi.fn(),
    zoomTo: vi.fn(),
    press: vi.fn(() => CROP),
    drag: vi.fn(),
    release: vi.fn(),
    rotate: vi.fn(),
    remove: vi.fn(),
    removed: 0,
    ...over,
  }
}

const COVER = { design: 'A', colour: '#3e3c3b' } as Cover

/** The host beside a front face with a photo and a title, as `CoverFaceView` lays them. */
function mount(photo: CoverPhoto, cover: Cover = COVER) {
  const view = render(
    <div data-testid="face">
      <div className="pk-cover">
        <span className="pk-cover-crop">
          <img alt="" />
        </span>
        <span className="pk-covertext" data-testid="title" />
      </div>
      <CoverPhotoHost cover={cover} photo={photo} />
    </div>,
  )
  return {
    ...view,
    rerenderWith: (next: CoverPhoto) => {
      view.rerender(
        <div data-testid="face">
          <div className="pk-cover">
            <span className="pk-cover-crop">
              <img alt="" />
            </span>
            <span className="pk-covertext" data-testid="title" />
          </div>
          <CoverPhotoHost cover={cover} photo={next} />
        </div>,
      )
    },
  }
}

const ring = (c: HTMLElement) => c.querySelector('.pk-coverphoto-ring')
function need<T>(value: T | null): T {
  if (value === null) throw new Error('not drawn')
  return value
}
const key = () => screen.getByRole('button', { name: 'Cover photo' })

describe('CoverPhotoHost', () => {
  afterEach(cleanup)

  it('at rest: the key after the title, a click on the front outside the title or Enter selects', () => {
    const photo = photoOf()
    const { container } = mount(photo)
    expect(key().tabIndex).toBe(0)
    expect(ring(container)).toBeNull()
    fireEvent.click(screen.getByTestId('title'))
    expect(photo.select).not.toHaveBeenCalled()
    fireEvent.click(container.querySelector('img') as Element)
    expect(photo.select).toHaveBeenCalledTimes(1)
    // fireEvent's result is false when the key's default is prevented
    expect(fireEvent.keyDown(key(), { key: 'Enter' })).toBe(false)
    expect(photo.select).toHaveBeenCalledTimes(2)
    expect(fireEvent.keyDown(key(), { key: ' ' })).toBe(false)
    expect(photo.select).toHaveBeenCalledTimes(3)
    expect(fireEvent.keyDown(key(), { key: 'a' })).toBe(true)
    expect(photo.select).toHaveBeenCalledTimes(3)
  })

  it('selected: a click on the front selects nothing again', () => {
    const select = vi.fn()
    const { container, rerenderWith } = mount(photoOf({ select }))
    rerenderWith(photoOf({ select, selected: true }))
    fireEvent.click(container.querySelector('img') as Element)
    expect(select).not.toHaveBeenCalled()
  })

  it('a bare front keeps the key out of the Tab order, and nothing selects', () => {
    const photo = photoOf({ can: false })
    const { container } = mount(photo)
    expect(key().tabIndex).toBe(-1)
    expect(key().getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(container.querySelector('img') as Element)
    expect(photo.select).not.toHaveBeenCalled()
  })

  it('selected: the ring and the photo bar without Caption; its buttons do the photo’s work', () => {
    const photo = photoOf({ selected: true })
    const { container } = mount(photo)
    expect(ring(container)).not.toBeNull()
    expect(ring(container)?.hasAttribute('data-missing')).toBe(false)
    expect(ring(container)?.hasAttribute('data-moving')).toBe(false)
    expect(screen.queryByRole('button', { name: 'Caption' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Rotate' }))
    expect(photo.rotate).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(photo.remove).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
    expect(photo.setOn).toHaveBeenCalledWith('replace')
    const bar = container.querySelector<HTMLElement>('.pk-pbar')
    expect(bar?.style.left).toBe('50%')
    expect(bar?.style.top).toBe('12px')
  })

  it('a press or a key on the bar ends the step: the next Zoom is a step of its own', () => {
    const photo = photoOf({ selected: true })
    mount(photo)
    const zoom = screen.getByRole('slider', { name: 'Zoom' })
    fireEvent.pointerDown(zoom)
    fireEvent.keyDown(zoom, { key: 'ArrowRight' })
    expect(photo.release).toHaveBeenCalledTimes(2)
    // a press off the bar is not its
    fireEvent.pointerDown(screen.getByTestId('title'))
    expect(photo.release).toHaveBeenCalledTimes(2)
  })

  it('a missing file: the ring says so and takes no drag', () => {
    const photo = photoOf({ selected: true, missing: true })
    const { container } = mount(photo)
    const r = need(ring(container))
    expect(r.hasAttribute('data-missing')).toBe(true)
    fireEvent.pointerDown(r, { button: 0, pointerId: 1, clientX: 0 })
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 50 })
    expect(photo.drag).not.toHaveBeenCalled()
  })

  it('a drag past 4 px moves the photo from where it was pressed; the release ends the step', () => {
    const photo = photoOf({ selected: true })
    const { container } = mount(photo)
    const r = need(ring(container))
    const capture = vi.fn()
    r.setPointerCapture = capture
    // a move or a release with no press is nobody's
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 40 })
    fireEvent.pointerUp(r, { pointerId: 1 })
    expect(photo.release).not.toHaveBeenCalled()
    fireEvent.pointerDown(r, {
      button: 0,
      pointerId: 1,
      clientX: 10,
      clientY: 10,
    })
    expect(photo.press).toHaveBeenCalledTimes(1)
    expect(capture).toHaveBeenCalledWith(1)
    fireEvent.pointerMove(r, { pointerId: 2, clientX: 40, clientY: 10 })
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 13, clientY: 10 })
    expect(photo.drag).not.toHaveBeenCalled()
    // 4 px: a drag
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 14, clientY: 10 })
    expect(r.hasAttribute('data-moving')).toBe(true)
    expect(photo.drag).toHaveBeenCalledTimes(1)
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 32, clientY: 15 })
    expect(photo.drag).toHaveBeenLastCalledWith(
      CROP,
      22,
      5,
      expect.objectContaining({ width: 0, height: 0 }),
    )
    // back near the press: the drag goes on
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 11, clientY: 10 })
    expect(photo.drag).toHaveBeenCalledTimes(3)
    fireEvent.pointerUp(r, { pointerId: 1, clientX: 32, clientY: 15 })
    expect(photo.release).toHaveBeenCalledTimes(1)
    expect(r.hasAttribute('data-moving')).toBe(false)
    expect(photo.letGo).not.toHaveBeenCalled()
  })

  it('a right press or a press with no photo place does not start a drag', () => {
    const photo = photoOf({ selected: true })
    const { container } = mount(photo)
    const r = need(ring(container))
    fireEvent.pointerDown(r, { button: 2, pointerId: 1 })
    container.querySelector('.pk-cover')?.remove()
    fireEvent.pointerDown(r, { button: 0, pointerId: 1 })
    expect(photo.press).not.toHaveBeenCalled()
    fireEvent.pointerUp(r, { pointerId: 1 })
    expect(photo.release).not.toHaveBeenCalled()
  })

  it('a click without a move on the title lets the photo go and types the title', () => {
    const photo = photoOf({ selected: true })
    const { container } = mount(photo)
    const r = need(ring(container))
    r.setPointerCapture = vi.fn()
    const title = screen.getByTestId('title')
    const typed = vi.fn()
    title.addEventListener('click', typed)
    // happy-dom has no hit test: the first click lands beside the title, the second on it
    const hits = vi
      .fn<() => Element[]>()
      .mockReturnValueOnce([r])
      .mockReturnValueOnce([r, title])
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: hits,
    })
    // not on the title: nothing; a cancel: nothing
    fireEvent.pointerDown(r, { button: 0, pointerId: 1 })
    fireEvent.pointerUp(r, { pointerId: 1 })
    fireEvent.pointerDown(r, { button: 0, pointerId: 1 })
    fireEvent.pointerCancel(r, { pointerId: 1 })
    expect(photo.letGo).not.toHaveBeenCalled()
    fireEvent.pointerDown(r, { button: 0, pointerId: 1 })
    fireEvent.pointerUp(r, { pointerId: 1 })
    expect(photo.letGo).toHaveBeenCalledTimes(1)
    expect(typed).toHaveBeenCalledTimes(1)
    Reflect.deleteProperty(document, 'elementsFromPoint')
  })

  it('after Remove the focus lands on the empty front’s key', () => {
    const { rerenderWith } = mount(photoOf({ selected: true }))
    expect(document.activeElement).toBe(document.body)
    rerenderWith(photoOf({ can: false, removed: 1 }))
    expect(document.activeElement).toBe(key())
  })

  it('on a dark cloth with a photo plate the ring has its light inner line', () => {
    const { container } = mount(photoOf(), {
      design: 'B',
      colour: '#3e3c3b',
    } as Cover)
    const layer = container.querySelector('.pk-coverphoto')
    expect(layer?.getAttribute('data-tone')).toBe('light')
    cleanup()
    // Photo all over on the same colour: the photo is the edge, one line
    const over = mount(photoOf(), { design: 'A', colour: '#3e3c3b' } as Cover)
    expect(
      over.container.querySelector('.pk-coverphoto')?.hasAttribute('data-tone'),
    ).toBe(false)
    cleanup()
    const light = mount(photoOf(), { design: 'B', colour: '#f4f1ea' } as Cover)
    expect(
      light.container
        .querySelector('.pk-coverphoto')
        ?.hasAttribute('data-tone'),
    ).toBe(false)
  })
})
