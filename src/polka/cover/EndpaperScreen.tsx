import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { groundOf, Pager, Picture, Toolbar, ToolbarRule } from '../kit'
import { BarSwitch, TableNote, type CoverCrop } from '../kitCover'
import { PhotoBar } from '../kitFrame'
import { CarryLayer } from '../editor/spread/CarryLayer'
import { OVER_ENDPAPER } from './carryStatus'
import { CarryStatus } from './CarryStatus'
import {
  ENDPAPER_WORDS,
  notesOf,
  pageOf,
  sheetOf,
  sheetPlace,
  type EndpaperSide,
  type PaperCrop,
  type Sheet,
} from './endpaperModel'
import './endpaper.css'
import { useBook } from './useCoverPicture'
import {
  setSame,
  useEndpaperDrop,
  useEndpaperPhoto,
  type EndpaperPhoto,
} from './useEndpaperPhoto'
import { useEnds, useScreenKeys, walk } from './walk'

/** A drag crops after 4 px (rd-cover 4.3, rd-book 4.3). */
const DRAG_PX = 4

/** The bar centred on the sheet, 12 px under its top (the kit's `EndpaperSelectionView`). */
const BAR_AT = { left: '50%', top: 12, translate: '-50% 0' } as const

/** The pager's arrows: the walk's screen before or after (P36b). */
const previous = () => {
  walk(-1)
}
const next = () => {
  walk(1)
}

function pct(f: number): string {
  return `${(f * 100).toFixed(3)}%`
}

/** A quarter turn: the image sized as its place turned (the crop's box is a size container), so it covers it again. */
function turned(turn: number): CSSProperties | undefined {
  const q = turn % 4
  if (q === 0) return undefined
  const rotate = `${String(q * 90)}deg`
  if (q === 2) return { rotate }
  return {
    width: '100cqh',
    height: '100cqw',
    left: '50%',
    top: '50%',
    translate: '-50% -50%',
    rotate,
  }
}

/** A photo as laid: whole, about the sheet's middle (the kit's `NO_CROP`). */
function asLaid(): CoverCrop {
  const zoom = 100
  return { zoom, x: 0, y: 0, turn: 0 }
}

/** The photo across the sheet (the kit's `EndpaperImageView`): `object-fit: cover` about its middle; the sheet's
 *  crop zooms, moves and turns it. While its picture is on its way the table's ground shows. */
function SheetImage({
  src,
  crop,
}: {
  src: string | undefined
  crop: CoverCrop
}) {
  const { x, y, zoom, turn } = crop
  return (
    <span
      className="pk-endphoto"
      style={{
        ...groundOf(),
        transform: `translate(${pct(x)}, ${pct(y)}) scale(${String(zoom / 100)})`,
      }}
    >
      {src === undefined ? null : (
        <Picture
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          style={{ objectPosition: '50% 50%', ...turned(turn) }}
        />
      )}
    </span>
  )
}

interface Drag {
  id: number
  x: number
  y: number
  from: PaperCrop
  place: DOMRect
  moved: boolean
}

/** The photo selected (the kit's `EndpaperSelectionView`): 2 px ink around the whole sheet, no handles, and the
 *  frame's `PhotoBar` without `Caption`, centred 12 px under the sheet's top. A drag on it moves the photo. */
function SheetSelection({ photo }: { photo: EndpaperPhoto }) {
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)
  if (!photo.selected) return null
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from: photo.press(),
      place: e.currentTarget.getBoundingClientRect(),
      moved: false,
    }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId || photo.missing) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_PX) return
      d.moved = true
      setMoving(true)
    }
    photo.drag(d.from, dx, dy, d.place)
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    photo.release()
    setMoving(false)
  }
  return (
    <div className="pk-endphoto-sel">
      <div
        className="pk-endphoto-ring"
        data-moving={moving ? '' : undefined}
        data-missing={photo.missing ? '' : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <PhotoBar
        zoom={photo.percent}
        onZoomChange={photo.zoomTo}
        on={photo.on}
        onOnChange={photo.setOn}
        onLetGo={photo.letGo}
        onRotate={photo.rotate}
        onRemove={photo.remove}
        missing={photo.missing}
        caption={false}
        place="upper"
        style={BAR_AT}
      />
    </div>
  )
}

/** The sheet on the table (the kit's `EndpaperSheet`): a spread of the book's page, lifted, both halves in the
 *  book's tint, the fold between them; a plain sheet's words in the right half; the two notes under it. The sheet
 *  is a button named by its side and what it holds; a click, Enter or Space selects its photo. */
function SheetView({
  sheet,
  page,
  photo,
}: {
  sheet: Sheet
  page: { w: number; h: number }
  photo: EndpaperPhoto
}) {
  const ref = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const [table, setTable] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      setTable({ w: el.clientWidth, h: el.clientHeight })
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  // the bar's Remove is gone with the photo: the focus goes to the plain sheet, not the page
  useEffect(() => {
    if (photo.removed > 0) paper.current?.focus()
  }, [photo.removed])
  const at = table ? sheetPlace(table.w, table.h, page) : null
  const [left, right] = notesOf(sheet.side)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    photo.select()
  }
  return (
    <div className="pk-endtable" ref={ref}>
      {at ? (
        <div
          className="pk-endsheet"
          style={{
            left: at.left,
            top: at.top,
            width: at.width,
            height: at.height,
          }}
        >
          <div
            ref={paper}
            className="pk-endsheet-paper"
            role="button"
            tabIndex={0}
            aria-label={sheet.name}
            data-side={sheet.side}
            style={{ background: sheet.tint }}
            onClick={photo.select}
            onKeyDown={onKey}
          >
            {sheet.assetId === undefined ? null : (
              <SheetImage src={photo.src} crop={sheet.crop ?? asLaid()} />
            )}
            <div
              className="pk-spread-gutter pk-endsheet-fold"
              aria-hidden="true"
            />
            {sheet.assetId === undefined ? (
              <span
                className="pk-endsheet-words"
                aria-hidden="true"
                data-tone={sheet.words.tone}
                data-full={sheet.words.alpha === 1 ? '' : undefined}
              >
                {ENDPAPER_WORDS}
              </span>
            ) : null}
          </div>
          <SheetSelection photo={photo} />
          <TableNote at="25%">{left}</TableNote>
          <TableNote at="75%">{right}</TableNote>
        </div>
      ) : null}
    </div>
  )
}

/** The endpaper's one bar (the kit's `EndpaperBar`): the pager `Front endpaper` or `Back endpaper`, a rule, the
 *  switch `Same on back endpaper` (on the back `Same as front endpaper`). The pager walks the sequence (P36b): the
 *  front's Previous is the Cover, the back's Next is off. */
function SheetBar({ side, same }: { side: EndpaperSide; same: boolean }) {
  const front = side === 'front'
  const { isFirst, isLast } = useEnds({ kind: 'endpaper', side })
  return (
    <div className="pk-endbar">
      <Toolbar aria-label="Endpaper">
        <Pager
          label={front ? 'Front endpaper' : 'Back endpaper'}
          onPrevious={previous}
          onNext={next}
          isFirst={isFirst}
          isLast={isLast}
        />
        <ToolbarRule />
        <BarSwitch isSelected={same} onChange={setSame}>
          {front ? 'Same on back endpaper' : 'Same as front endpaper'}
        </BarSwitch>
      </Toolbar>
    </div>
  )
}

/**
 * An Endpaper screen (Designer Spec rd-prod-w5 §7 P36a; UI ref `uikit#/feature/endpapers`): the sheet in the tint
 * of the cover's colour (`tintOf`), its words by `wordsOn`, one photo across the whole sheet (§11) with the stored
 * crop read against the sheet; its bar with the switch `Same on back endpaper` (`setEndpapersSame`, one step). While
 * the switch is on the back shows the front's. A carried tray photo lies across the sheet (`useEndpaperDrop`
 * under P13's `CarryLayer`); while it is carried the status line says so (`CarryStatus`, M290). ← → walk as the pager (P36b); Esc with nothing picked goes back to the whole book.
 */
export function EndpaperScreen({ side }: { side: EndpaperSide }) {
  const book = useBook()
  const sheet = sheetOf(book, side)
  const photo = useEndpaperPhoto(book, side)
  useEndpaperDrop(side)
  useScreenKeys(photo.selected)
  return (
    <>
      <SheetView key={side} sheet={sheet} page={pageOf(book)} photo={photo} />
      <SheetBar side={side} same={sheet.same} />
      <CarryStatus sentence={OVER_ENDPAPER} />
      <CarryLayer />
    </>
  )
}
