import { useState } from "react"
import { Button, Disclosure, DisclosurePanel, type Key } from "react-aria-components"
import type { Photo } from "../../book/demo/book"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { Section } from "../../ui/Section/Section"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Slider } from "../../ui/Slider/Slider"
import { type PhotoFile, signed } from "../demo/inspector"
import { STRAIGHTEN_LIMIT, STRAIGHTEN_STEP, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "../demo/limits"
import { IconGroup } from "./Inspector"

/* The Photo section of a photo frame (Designer spec rd-design 3 row PhotoSection, 4.7; Studio `_insp.js` `photo`,
   `_design.js` `photoSec`; `05`): 326.5 tall. The file (its place 64 × 48, name, pixels, ppi), Fill / Fit, Zoom,
   Straighten, the turn and flip row, Adjust folded with its summary, Reset crop and Remove from frame. The low,
   missing and empty states and Adjust's rows are D10's. Kit only: the settings live in the section. */

export interface PhotoSectionProps {
  photo: Photo
  file: PhotoFile
  /** Pixels per inch at the frame's printed width. */
  ppi: number
  /** Adjust starts opened. */
  defaultAdjustOpen?: boolean
}

const FILL_FIT = [
  { id: "fill", label: "Fill" },
  { id: "fit", label: "Fit" },
] as const

const TURNS = [
  { id: "rotL", icon: "rotL", label: "Rotate left" },
  { id: "rotR", icon: "rotR", label: "Rotate right" },
  { id: "flipH", icon: "flipH", label: "Flip horizontal" },
  { id: "flipV", icon: "flipV", label: "Flip vertical" },
] as const

const ADJUST = ["Brightness", "Contrast", "Saturation"] as const
type Adjust = Record<(typeof ADJUST)[number], number>
const NO_ADJUST: Adjust = { Brightness: 0, Contrast: 0, Saturation: 0 }

const degrees = (v: number) => `${v < 0 ? "−" : ""}${String(Math.abs(v))}°`

export function PhotoSection({ photo, file, ppi, defaultAdjustOpen }: PhotoSectionProps) {
  const [fit, setFit] = useState<Key>("fill")
  const [zoom, setZoom] = useState(ZOOM_MIN)
  const [straighten, setStraighten] = useState(0)
  const [adjust, setAdjust] = useState<Adjust>(NO_ADJUST)
  return (
    <Section title="Photo">
      <div className="pk-insp-file-row">
        <span className="pk-insp-thumb">
          <img src={photo.src} alt="" />
        </span>
        <div className="pk-insp-file">
          <b className="pk-insp-file-name">{file.name}</b>
          <span className="pk-insp-file-px">{`${String(file.w)} × ${String(file.h)} px`}</span>
          <span className="pk-insp-file-ppi">
            <span className="pk-insp-ppi">{`${String(ppi)} ppi`}</span>
          </span>
        </div>
      </div>
      <div className="pk-insp-wide">
        <Segmented aria-label="Fill or fit" items={FILL_FIT} selectedKey={fit} onSelectionChange={setFit} />
      </div>
      <Slider
        label="Zoom"
        minValue={ZOOM_MIN}
        maxValue={ZOOM_MAX}
        step={ZOOM_STEP}
        value={zoom}
        onChange={setZoom}
        format={(v) => `${String(v)} %`}
      />
      <Slider
        label="Straighten"
        isCentered
        minValue={-STRAIGHTEN_LIMIT}
        maxValue={STRAIGHTEN_LIMIT}
        step={STRAIGHTEN_STEP}
        value={straighten}
        onChange={setStraighten}
        format={degrees}
      />
      <IconGroup aria-label="Turn and flip" commands={TURNS} />
      <Disclosure className="pk-insp-fold" defaultExpanded={defaultAdjustOpen}>
        {({ isExpanded }) => (
          <>
            <Button slot="trigger" className="pk-insp-fold-h">
              <span className="pk-insp-fold-word">
                <Icon name={isExpanded ? "down" : "right"} />
                <span>Adjust</span>
              </span>
              {isExpanded ? null : (
                <span className="pk-insp-fold-sum">
                  {ADJUST.map((k) => (
                    <span key={k}>{`${k} ${signed(adjust[k])}`}</span>
                  ))}
                </span>
              )}
            </Button>
            <DisclosurePanel className="pk-insp-fold-b">
              {ADJUST.map((k) => (
                <Slider
                  key={k}
                  label={k}
                  isCentered
                  minValue={-100}
                  maxValue={100}
                  value={adjust[k]}
                  onChange={(v) => {
                    setAdjust((a) => ({ ...a, [k]: v }))
                  }}
                  format={signed}
                />
              ))}
              <div className="pk-insp-links">
                <Link
                  onPress={() => {
                    setAdjust(NO_ADJUST)
                  }}
                >
                  Reset adjustments
                </Link>
              </div>
            </DisclosurePanel>
          </>
        )}
      </Disclosure>
      <div className="pk-insp-links">
        <Link
          onPress={() => {
            setZoom(ZOOM_MIN)
            setStraighten(0)
          }}
        >
          Reset crop
        </Link>
        <Link>Remove from frame</Link>
      </div>
    </Section>
  )
}
