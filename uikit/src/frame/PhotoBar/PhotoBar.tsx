import { forwardRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react"
import { Button as AriaButton, ToggleButton } from "react-aria-components"
import { Slider } from "../../ui/Slider/Slider"
import type { PhotoBarPlace } from "./placePhotoBar"
import "./PhotoBar.css"

/** The two buttons that stay on while their work goes on (Caption while typed, Replace while a photo is chosen). */
export type PhotoBarToggle = "caption" | "replace"

/** A specimen's forced states (components card): `zoom: "drag"` shows the halo; a button `hover`, `focus`,
 *  `pressed`. */
export interface PhotoBarForce {
  zoom?: "drag"
  rotate?: string
  caption?: string
  replace?: string
  remove?: string
}

export interface PhotoBarProps {
  /** The photo's zoom in its frame, 100–400 (%). */
  zoom: number
  onZoomChange: (zoom: number) => void
  /** The button switched on, if any. */
  on: PhotoBarToggle | null
  onOnChange: (on: PhotoBarToggle | null) => void
  /** Esc: lets the photo go (after switching off Caption or Replace). */
  onLetGo: () => void
  onRotate?: () => void
  onRemove?: () => void
  /** Which edge of the photo the bar stands inside (`placePhotoBar`). */
  place: PhotoBarPlace
  style?: CSSProperties
  force?: PhotoBarForce
  /** The photo's file is missing (rd-book Spec 4.8): Replace and Remove only. */
  missing?: boolean
  /** `false` leaves `Caption` out (the cover's photo, Designer spec rd-cover 3 `CoverPhoto`). */
  caption?: boolean
  /** The bar lies on a dark cloth: a 1 px edge in its own rule colour before its shadow (rd-cover-2 3, Studio
   *  `.pbar.is-edge`). */
  edge?: boolean
}

export const ZOOM_MIN = 100
export const ZOOM_MAX = 400
const STEP = 5
const SHIFT_STEP = 25

const PERCENT: Intl.NumberFormatOptions = { style: "unit", unit: "percent" }

/** The dark bar of a selected photo (spec rd-frame 3 `PhotoBar`, 4.7; Studio `.pbar.is-in`, kit.css 395–399,
 *  977–983): zoom, a rule, Rotate, Caption, Replace, Remove. Tab walks the slider and the four buttons; Esc
 *  switches Caption or Replace off, else lets the photo go. */
export const PhotoBar = forwardRef<HTMLDivElement, PhotoBarProps>(function PhotoBar(
  { zoom, onZoomChange, on, onOnChange, onLetGo, onRotate, onRemove, place, style, force = {}, missing, caption = true, edge = false },
  ref,
) {
  // a double click on Zoom returns the photo to 100 % (spec demo-behaviour 3.3)
  function onDoubleClick(e: MouseEvent<HTMLDivElement>) {
    if (e.target instanceof Element && e.target.closest(".pk-pbar-zoom")) onZoomChange(ZOOM_MIN)
  }
  // Shift + arrows step 25 (RAC's page step for 100–400 is 30).
  function onKeyDownCapture(e: KeyboardEvent<HTMLDivElement>) {
    if (!e.shiftKey || !(e.target instanceof HTMLInputElement) || e.target.type !== "range") return
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (dir === undefined) return
    e.preventDefault()
    e.stopPropagation()
    onZoomChange(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom + dir * SHIFT_STEP)))
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Escape") return
    e.preventDefault()
    e.stopPropagation()
    if (on === null) onLetGo()
    else onOnChange(null)
  }
  const toggle = (id: PhotoBarToggle, word: string) => (
    <ToggleButton
      className="pk-pbar-btn"
      isSelected={on === id}
      onChange={(sel) => onOnChange(sel ? id : null)}
      data-force={force[id]}
    >
      {word}
    </ToggleButton>
  )
  return (
    <div
      ref={ref}
      className="pk-pbar"
      role="toolbar"
      aria-label="Photo"
      data-place={place}
      data-edge={edge ? "" : undefined}
      style={style}
      onKeyDownCapture={onKeyDownCapture}
      onKeyDown={onKeyDown}
      onDoubleClick={onDoubleClick}
    >
      {missing ? null : <>
      <Slider
        className="pk-pbar-zoom"
        label="Zoom"
        minValue={ZOOM_MIN}
        maxValue={ZOOM_MAX}
        step={STEP}
        value={zoom}
        onChange={(v) => onZoomChange(v)}
        formatOptions={PERCENT}
        format={(v) => `${String(v)} %`}
        {...(force.zoom === undefined ? {} : { "data-force": force.zoom })}
      />
      <i className="pk-pbar-rule" aria-hidden="true" />
      <AriaButton
        className="pk-pbar-btn"
        {...(onRotate === undefined ? {} : { onPress: onRotate })}
        {...(force.rotate === undefined ? {} : { "data-force": force.rotate })}
      >
        Rotate
      </AriaButton>
      {caption ? toggle("caption", "Caption") : null}
      </>}
      {toggle("replace", "Replace")}
      <AriaButton
        className="pk-pbar-btn"
        {...(onRemove === undefined ? {} : { onPress: onRemove })}
        {...(force.remove === undefined ? {} : { "data-force": force.remove })}
      >
        Remove
      </AriaButton>
    </div>
  )
})
