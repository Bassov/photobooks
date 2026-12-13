import type { CSSProperties } from "react"
import {
  Label,
  Slider as AriaSlider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  type SliderProps as AriaSliderProps,
} from "react-aria-components"
import "./Slider.css"

export interface SliderProps extends Omit<AriaSliderProps<number>, "children" | "className" | "style"> {
  /** The row's word at the left (76 px, `--ink-2`). Without one, give `aria-label`. */
  label?: string
  /** The value at the right end as read (mono 12, ink): `(v) => \`${v} mm\``. Without it, no value. */
  format?: (value: number) => string
  /** A value that runs from the middle (Straighten): the line has no ink part. */
  isCentered?: boolean
  className?: string
  /** A specimen's forced state: `hover`, `focus` (space-separated). */
  "data-force"?: string
}

/** One value along a line (spec 4, Studio .k-sld in a .k-r row): one thumb only (D10). Arrows step,
 *  Home / End go to the ends. */
export function Slider({ label, format, isCentered, className, ...props }: SliderProps) {
  return (
    <AriaSlider<number> {...props} className={className ? `pk-slider ${className}` : "pk-slider"}>
      {label === undefined ? null : <Label className="pk-slider-label">{label}</Label>}
      <SliderTrack className="pk-slider-track">
        {({ state }) => (
          <>
            <span
              className="pk-slider-line"
              data-centered={isCentered ? "" : undefined}
              style={{ "--v": `${state.getThumbPercent(0) * 100}%` } as CSSProperties}
            />
            <SliderThumb className="pk-slider-thumb" />
          </>
        )}
      </SliderTrack>
      {format === undefined ? null : (
        <SliderOutput className="pk-slider-value">{({ state }) => format(state.getThumbValue(0))}</SliderOutput>
      )}
    </AriaSlider>
  )
}
