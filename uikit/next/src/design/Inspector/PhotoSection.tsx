import { useState } from "react"
import { Button as AriaButton, DialogTrigger, Disclosure, DisclosurePanel, type Key } from "react-aria-components"
import type { Photo } from "../../book/demo/book"
import { MissingReview } from "../../book/MissingReview/MissingReview"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { Section } from "../../ui/Section/Section"
import { Segmented } from "../../ui/Segmented/Segmented"
import { Slider } from "../../ui/Slider/Slider"
import { type Adjust, ADJUST, NO_ADJUST, type PhotoFile, type PhotoState, signed } from "../demo/inspector"
import { STRAIGHTEN_LIMIT, STRAIGHTEN_STEP, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "../demo/limits"
import type { PhotoFit } from "../demo/state"
import { IconGroup } from "./Inspector"

/* The Photo section of a frame (Designer spec rd-design 3 row PhotoSection, 4.7; Studio `_insp.js` `photo`,
   `_design.js` `photoSec`, `photoSecEmpty`, `photoSecMissing`; `05`, `05e`, `38`). Four states:
   - photo (326.5 tall in `05`): the file (its place 64 × 48, name, pixels, ppi), Fill / Fit, Zoom, Straighten, the
     turn and flip row, Adjust folded with its summary (opened: three sliders −100 to +100 and `Reset adjustments`),
     Reset crop and Remove from frame;
   - low: the same, the ppi chip carries the 11 px triangle and says `121 ppi, low at this size` (row 53);
   - missing (126 tall, 127 with the section's hairline): rd-book's missing frame as the place, the name,
     `Not in <folder>`, `Review missing files` and `Remove from frame`;
   - empty (133 tall): the empty frame's ground, `No photo`, `Drag one here from Photos`, `Place photo…`.
   Kit only: the settings live in the section, but Fill / Fit and Zoom are the frame's when it gives them (Design's
   demo: the page follows). */

export interface PhotoSectionProps {
  /** Default `photo`. */
  state?: PhotoState
  /** The photo in the frame (not read when `empty`). */
  photo?: Photo
  file?: PhotoFile
  /** Pixels per inch at the frame's printed width. */
  ppi?: number
  /** The book's folder (`missing`: `Not in 2026-02 Oahu`). */
  folder?: string
  /** Where the frame is (`missing`: the review's row, `Page 7`); `this frame` when left out. */
  where?: string
  /** Adjust starts opened. */
  defaultAdjustOpen?: boolean
  /** The three adjustments at the start (`38`: +12, 0, −8). */
  defaultAdjust?: Adjust
  /** `Fill` / `Fit` as the frame holds it, and its change (rd-design 4.7: the page follows); the section's own when
   *  left out. */
  fit?: PhotoFit
  onFit?: (fit: PhotoFit) => void
  /** The photo's zoom in per cent as the frame's crop holds it, and its change; the section's own when left out. */
  zoom?: number
  onZoom?: (zoom: number) => void
  /** `Reset crop`: the photo back as it was placed (zoom 100 %, not moved). */
  onResetCrop?: () => void
  /** `Remove from frame`: the frame is left empty. */
  onRemove?: () => void
  /** `empty`: `Place photo…` shows the photos and starts picking (rd-design D18). */
  onPlace?: () => void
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

/** The whole place: rd-book's frame drawn into the 64 × 48 box. */
const WHOLE = { x: 0, y: 0, w: 1, h: 1 }

const degrees = (v: number) => `${v < 0 ? "−" : ""}${String(Math.abs(v))}°`

/** The place, the name and what is said under it (`.k-r` with `.k-thumb`, `.k-file`). */
function FileRow({ state, photo, file, ppi, folder }: PhotoSectionProps) {
  if (state === "empty")
    return (
      <div className="pk-insp-file-row">
        <span className="pk-insp-thumb" data-kind="empty" />
        <div className="pk-insp-file">
          <b className="pk-insp-file-name" data-ui="">
            No photo
          </b>
          <span className="pk-insp-file-px">Drag one here from Photos</span>
        </div>
      </div>
    )
  const name = file?.name ?? ""
  if (state === "missing")
    return (
      <div className="pk-insp-file-row">
        <span className="pk-insp-thumb" data-kind="missing">
          {photo ? <Slot frame={WHOLE} photo={{ ...photo, missing: true }} /> : null}
        </span>
        <div className="pk-insp-file">
          <b className="pk-insp-file-name">{name}</b>
          <span className="pk-insp-file-px">{`Not in ${folder ?? ""}`}</span>
        </div>
      </div>
    )
  const low = state === "low"
  return (
    <div className="pk-insp-file-row">
      <span className="pk-insp-thumb">{photo ? <img src={photo.src} alt="" /> : null}</span>
      <div className="pk-insp-file">
        <b className="pk-insp-file-name">{name}</b>
        <span className="pk-insp-file-px">{`${String(file?.w ?? 0)} × ${String(file?.h ?? 0)} px`}</span>
        <span className="pk-insp-file-ppi" data-low={low ? "" : undefined}>
          <span className="pk-insp-ppi" data-low={low ? "" : undefined}>
            {low ? <Icon name="tri" /> : null}
            <span>{low ? `${String(ppi ?? 0)} ppi, low at this size` : `${String(ppi ?? 0)} ppi`}</span>
          </span>
        </span>
      </div>
    </div>
  )
}

/** `Review missing files` (rd-book hand-off 4.8): rd-book's review of the frame's file over the link. Its cross takes
 *  the photo out of the frame (`Remove from frame`); looking in another folder or checking it again finds nothing in
 *  the kit, so they close the review, as Stop and Relink do. */
function Review({ photo, file, folder, where, onRemove }: PhotoSectionProps) {
  const [open, setOpen] = useState(false)
  const close = () => {
    setOpen(false)
  }
  const files = photo ? [{ id: photo.id, file: file?.name ?? "", where: where ?? "this frame" }] : []
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Link>Review missing files</Link>
      <MissingReview
        folder={folder ?? ""}
        files={files}
        state="rest"
        onLook={close}
        onCheck={close}
        onStop={close}
        onRelink={close}
        onRemove={() => {
          close()
          onRemove?.()
        }}
      />
    </DialogTrigger>
  )
}

export function PhotoSection(props: PhotoSectionProps) {
  const { state = "photo", defaultAdjustOpen, defaultAdjust, onRemove, onFit, onZoom, onResetCrop } = props
  const [ownFit, setOwnFit] = useState<PhotoFit>("fill")
  const [ownZoom, setOwnZoom] = useState(ZOOM_MIN)
  const fit = props.fit ?? ownFit
  const zoom = props.zoom ?? ownZoom
  const setFit = (k: Key) => {
    const next: PhotoFit = k === "fit" ? "fit" : "fill"
    setOwnFit(next)
    onFit?.(next)
  }
  const setZoom = (v: number) => {
    setOwnZoom(v)
    onZoom?.(v)
  }
  const [straighten, setStraighten] = useState(0)
  const [adjust, setAdjust] = useState<Adjust>(defaultAdjust ?? NO_ADJUST)
  if (state === "empty")
    return (
      <Section title="Photo">
        <FileRow {...props} />
        <div className="pk-insp-cmd">
          <Button form="command" size={28} onPress={props.onPlace}>
            Place photo…
          </Button>
        </div>
      </Section>
    )
  if (state === "missing")
    return (
      <Section title="Photo">
        <FileRow {...props} />
        <div className="pk-insp-links">
          <Review {...props} />
          <Link onPress={onRemove}>Remove from frame</Link>
        </div>
      </Section>
    )
  return (
    <Section title="Photo">
      <FileRow {...props} />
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
            <AriaButton slot="trigger" className="pk-insp-fold-h">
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
            </AriaButton>
            <DisclosurePanel className="pk-insp-fold-b">
              {ADJUST.map((k) => (
                // a double click on the slider puts it back to 0 (spec 4.7)
                <div
                  key={k}
                  className="pk-insp-adj"
                  onDoubleClick={() => {
                    setAdjust((a) => ({ ...a, [k]: 0 }))
                  }}
                >
                  <Slider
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
                </div>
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
            setOwnZoom(ZOOM_MIN)
            setStraighten(0)
            onResetCrop?.()
          }}
        >
          Reset crop
        </Link>
        <Link onPress={onRemove}>Remove from frame</Link>
      </div>
    </Section>
  )
}
