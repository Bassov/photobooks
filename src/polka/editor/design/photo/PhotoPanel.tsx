import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  Button as AriaButton,
  DialogTrigger,
  Disclosure,
  DisclosurePanel,
  type Key,
} from 'react-aria-components'
import type { Frame } from '../../../../core'
import {
  dispatchBookOp,
  getAssetAspectSnapshot,
  getAssetCacheKey,
  getAssetDisplayName,
  getAssetPixelSizeSnapshot,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { isAssetLowRes } from '../../../../editor/pageFillLowRes'
import {
  getPhotoRootSessionSnapshot,
  subscribePhotoRootSession,
} from '../../../../editor/photoRootSession'
import {
  getProblemRevisionSnapshot,
  missingAssetChecker,
} from '../../../../editor/relink/hatch'
import { subscribeRelink } from '../../../../editor/relink/statusStore'
import {
  ensureThumb,
  getThumbUrl,
  subscribeThumb,
} from '../../../../editor/thumbCache'
import {
  Button,
  groundOf,
  Icon,
  Link,
  Picture,
  Section,
  Segmented,
  Slider,
} from '../../../kit'
import { Slot } from '../../../kitBook'
import {
  ADJUST,
  IconGroup,
  NO_ADJUST,
  signed,
  STRAIGHTEN_LIMIT,
  STRAIGHTEN_STEP,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  type Adjust,
  type PhotoState,
} from '../../../kitDesign'
import { useMissingTray } from '../../missing/missingModel'
import { ReviewHost } from '../../missing/ReviewHost'
import { placePhoto } from './usePlace'
import {
  PHOTO_WORDS,
  photoOp,
  photoPpi,
  photoValues,
  type PhotoChange,
  type PhotoValues,
} from './photoEdit'

const FILL_FIT = [
  { id: 'fill', label: 'Fill' },
  { id: 'fit', label: 'Fit' },
] as const

const TURNS = [
  { id: 'rotL', icon: 'rotL', label: 'Rotate left' },
  { id: 'rotR', icon: 'rotR', label: 'Rotate right' },
  { id: 'flipH', icon: 'flipH', label: 'Flip horizontal' },
  { id: 'flipV', icon: 'flipV', label: 'Flip vertical' },
] as const

/** The kit's turn and flip commands as the section's changes. */
const TURN_CHANGE: Readonly<Record<string, PhotoChange>> = {
  rotL: { kind: 'turn', by: -1 },
  rotR: { kind: 'turn', by: 1 },
  flipH: { kind: 'flip', axis: 'h' },
  flipV: { kind: 'flip', axis: 'v' },
}

/** The whole place: the missing frame drawn into the 64 × 48 box. */
const WHOLE = { x: 0, y: 0, w: 1, h: 1 }
const MIDDLE = { x: 0.5, y: 0.5 }

const degrees = (v: number) => `${v < 0 ? '−' : ''}${String(Math.abs(v))}°`

/** What the section says of the frame's file. */
export interface PhotoFacts {
  state: PhotoState
  name: string
  w: number
  h: number
  ppi: number
  thumb: string | undefined
  folder: string
}

interface PhotoViewProps {
  facts: PhotoFacts
  values: PhotoValues
  /** `held`: a slider's move, one step with the rest of its press; else a step of its own. */
  onChange: (change: PhotoChange, held?: boolean) => void
  /** The missing state's way to P18's review (`ReviewLink`). */
  review?: ReactNode
  onRemove: () => void
  onPlace: () => void
}

/** The place, the name and what is said under it (the kit's `FileRow`). */
function FileRow({ facts }: { facts: PhotoFacts }) {
  if (facts.state === 'empty')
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
  if (facts.state === 'missing')
    return (
      <div className="pk-insp-file-row">
        <span className="pk-insp-thumb" data-kind="missing">
          <Slot
            frame={WHOLE}
            photo={{
              src: facts.thumb ?? '',
              alt: '',
              focus: MIDDLE,
              missing: true,
            }}
          />
        </span>
        <div className="pk-insp-file">
          <b className="pk-insp-file-name">{facts.name}</b>
          <span className="pk-insp-file-px">{`Not in ${facts.folder}`}</span>
        </div>
      </div>
    )
  const low = facts.state === 'low' ? '' : undefined
  return (
    <div className="pk-insp-file-row">
      <span className="pk-insp-thumb" style={groundOf(undefined)}>
        {facts.thumb === undefined ? null : (
          <Picture src={facts.thumb} alt="" />
        )}
      </span>
      <div className="pk-insp-file">
        <b className="pk-insp-file-name">{facts.name}</b>
        <span className="pk-insp-file-px">{`${String(facts.w)} × ${String(facts.h)} px`}</span>
        <span className="pk-insp-file-ppi" data-low={low}>
          <span className="pk-insp-ppi" data-low={low}>
            {low === undefined ? null : <Icon name="tri" />}
            <span>
              {low === undefined
                ? `${String(facts.ppi)} ppi`
                : `${String(facts.ppi)} ppi, low at this size`}
            </span>
          </span>
        </span>
      </div>
    </div>
  )
}

/** Adjust, folded with its summary; opened: the three sliders and `Reset adjustments`. */
function AdjustFold({
  adjust,
  onChange,
}: {
  adjust: Adjust
  onChange: PhotoViewProps['onChange']
}) {
  const set = (next: Adjust, held = false) => {
    onChange({ kind: 'adjust', adjust: next }, held)
  }
  return (
    <Disclosure className="pk-insp-fold">
      {({ isExpanded }) => (
        <>
          <AriaButton slot="trigger" className="pk-insp-fold-h">
            <span className="pk-insp-fold-word">
              <Icon name={isExpanded ? 'down' : 'right'} />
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
              // a double click on the slider puts it back to 0 (kit spec 4.7)
              <div
                key={k}
                className="pk-insp-adj"
                onDoubleClick={() => {
                  set({ ...adjust, [k]: 0 })
                }}
              >
                <Slider
                  label={k}
                  isCentered
                  minValue={-100}
                  maxValue={100}
                  value={adjust[k]}
                  onChange={(v) => {
                    set({ ...adjust, [k]: v }, true)
                  }}
                  format={signed}
                />
              </div>
            ))}
            <div className="pk-insp-links">
              <Link
                onPress={() => {
                  set(NO_ADJUST)
                }}
              >
                Reset adjustments
              </Link>
            </div>
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  )
}

/** The photo's controls: Fill / Fit, Zoom, Straighten, the turn and flip row, Adjust, the two links. */
function Controls({
  values,
  onChange,
  onRemove,
}: Pick<PhotoViewProps, 'values' | 'onChange' | 'onRemove'>) {
  return (
    <>
      <div className="pk-insp-wide">
        <Segmented
          aria-label="Fill or fit"
          items={FILL_FIT}
          selectedKey={values.fit}
          onSelectionChange={(k: Key) => {
            onChange({ kind: 'fit', fit: k === 'fit' ? 'fit' : 'fill' })
          }}
        />
      </div>
      {/* a double click on a row puts it back: Zoom 100 %, Straighten 0° */}
      <div
        className="pk-insp-dbl"
        onDoubleClick={() => {
          onChange({ kind: 'enlarge', percent: ZOOM_MIN })
        }}
      >
        <Slider
          label="Zoom"
          minValue={ZOOM_MIN}
          maxValue={ZOOM_MAX}
          step={ZOOM_STEP}
          value={Math.round(values.percent)}
          onChange={(percent) => {
            onChange({ kind: 'enlarge', percent }, true)
          }}
          format={(v) => `${String(v)} %`}
        />
      </div>
      <div
        className="pk-insp-dbl"
        onDoubleClick={() => {
          onChange({ kind: 'straighten', deg: 0 })
        }}
      >
        <Slider
          label="Straighten"
          isCentered
          minValue={-STRAIGHTEN_LIMIT}
          maxValue={STRAIGHTEN_LIMIT}
          step={STRAIGHTEN_STEP}
          value={values.straighten}
          onChange={(deg) => {
            onChange({ kind: 'straighten', deg }, true)
          }}
          format={degrees}
        />
      </div>
      <IconGroup
        aria-label="Turn and flip"
        commands={TURNS}
        onCommand={(id) => {
          const change = TURN_CHANGE[id]
          if (change !== undefined) onChange(change)
        }}
      />
      <AdjustFold adjust={values.adjust} onChange={onChange} />
      <div className="pk-insp-links">
        <Link
          onPress={() => {
            onChange({ kind: 'reset' })
          }}
        >
          Reset crop
        </Link>
        <Link onPress={onRemove}>Remove from frame</Link>
      </div>
    </>
  )
}

/** P18's review of missing files, anchored at this link as the tray anchors it at its own; open only when opened
 *  from here, so the tray's link (if shown) keeps its own popover shut. */
function ReviewLink() {
  const { missingOpen, onMissingOpen } = useMissingTray()
  const [here, setHere] = useState(false)
  return (
    <DialogTrigger
      isOpen={missingOpen && here}
      onOpenChange={(next) => {
        setHere(next)
        onMissingOpen(next)
      }}
    >
      <Link>Review missing files</Link>
      <ReviewHost />
    </DialogTrigger>
  )
}

/** The kit's `PhotoSection` look (rd-design 4.7), drawn here: its module reaches the kit's sample through
 *  `PhotoInFrame`'s `paperSrc`, so the door cannot open it (T6). Four states: photo, low, missing, empty. */
function PhotoView(props: PhotoViewProps) {
  const { facts } = props
  if (facts.state === 'empty')
    return (
      <Section title="Photo">
        <FileRow facts={facts} />
        <div className="pk-insp-cmd">
          <Button form="command" size={28} onPress={props.onPlace}>
            Place photo…
          </Button>
        </div>
      </Section>
    )
  if (facts.state === 'missing')
    return (
      <Section title="Photo">
        <FileRow facts={facts} />
        <div className="pk-insp-links">
          {props.review}
          <Link onPress={props.onRemove}>Remove from frame</Link>
        </div>
      </Section>
    )
  return (
    <Section title="Photo">
      <FileRow facts={facts} />
      <Controls {...props} />
    </Section>
  )
}

function readFolder(): string {
  return (
    getPhotoRootSessionSnapshot().photoFolderLabel ??
    getBookStoreSnapshot().book.title ??
    ''
  )
}

const NO_ASSET = ''

/** The facts of a frame's file, kept live: its thumb, its size, missing or low (the tray's rule, tracker r15). */
function usePhotoFacts(frame: Frame): PhotoFacts {
  const assetId = frame.assetId ?? NO_ASSET
  const thumb = useSyncExternalStore(
    (fn) => subscribeThumb(assetId, fn),
    () => getThumbUrl(assetId),
  )
  const revision = useSyncExternalStore(
    subscribeRelink,
    getProblemRevisionSnapshot,
  )
  const folder = useSyncExternalStore(subscribePhotoRootSession, readFolder)
  // the book store carries the session's sizes and the print profile the low rule reads
  // read as numbers: the snapshot is a new object each call
  const widthPx = useSyncExternalStore(
    subscribeBookStore,
    () => getAssetPixelSizeSnapshot(assetId)?.widthPx,
  )
  const heightPx = useSyncExternalStore(
    subscribeBookStore,
    () => getAssetPixelSizeSnapshot(assetId)?.heightPx,
  )
  const size =
    widthPx === undefined || heightPx === undefined
      ? undefined
      : { widthPx, heightPx }
  const low = useSyncExternalStore(
    subscribeBookStore,
    () => assetId !== NO_ASSET && isAssetLowRes(assetId),
  )
  useEffect(() => {
    if (assetId !== NO_ASSET) ensureThumb(assetId, getAssetCacheKey(assetId))
  }, [assetId])
  const state: PhotoState =
    assetId === NO_ASSET
      ? 'empty'
      : missingAssetChecker(revision)(assetId)
        ? 'missing'
        : low
          ? 'low'
          : 'photo'
  return {
    state,
    name: assetId === NO_ASSET ? '' : getAssetDisplayName(assetId),
    w: size?.widthPx ?? 0,
    h: size?.heightPx ?? 0,
    ppi:
      photoPpi(
        frame,
        assetId === NO_ASSET ? 1 : getAssetAspectSnapshot(assetId),
        size,
      ) ?? 0,
    thumb,
    folder,
  }
}

/** A fresh coalesce key: every op of one press (a slider from press to release) is one undo step. */
const nextKey = (): string => `design-photo:${crypto.randomUUID()}`

/**
 * The Photo section of a photo or empty frame (Spec rd-prod-w3 §11 P28b): the kit's `PhotoSection` fed by the
 * frame. Fill / Fit → `setFit`; Zoom, Straighten, the turn and flips → `setCrop` (through `photoRotate.ts`);
 * Adjust → `setFrameAdjust`; `Reset crop` → `resetCrop`; each change one named step, one per press.
 */
export function PhotoPanel({
  spreadId,
  frame,
}: {
  spreadId: string
  frame: Frame
}) {
  const facts = usePhotoFacts(frame)
  const key = useRef(nextKey())
  const fresh = () => {
    key.current = nextKey()
  }
  const target = { spreadId, frameId: frame.id }
  const change = (c: PhotoChange, held = false) => {
    // the book's frame now: a slider's moves come faster than this panel's renders
    const now = getBookStoreSnapshot()
      .book.spreads.find((s) => s.id === spreadId)
      ?.frames.find((f) => f.id === frame.id)
    if (now?.assetId === undefined) return
    const op = photoOp(c, target, now, getAssetAspectSnapshot(now.assetId))
    if (op === null) return
    dispatchBookOp(op, held ? key.current : nextKey(), PHOTO_WORDS[c.kind])
  }
  return (
    // no box of its own: the section stays the panel body's child for the kit's layout
    <div
      className="po-photo-panel"
      style={{ display: 'contents' }}
      onPointerDownCapture={fresh}
      onKeyDownCapture={fresh}
    >
      <PhotoView
        facts={facts}
        values={photoValues(frame)}
        onChange={change}
        review={<ReviewLink />}
        onRemove={() => {
          dispatchBookOp({ type: 'unplace', ...target }, nextKey())
        }}
        onPlace={() => {
          placePhoto(spreadId, frame.id)
        }}
      />
    </div>
  )
}
