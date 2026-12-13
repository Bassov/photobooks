import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { BookDemo, type BookStart } from "../../book/demo/BookDemo"
import { SessionPreview } from "../../book/demo/SessionPreview"
import { PreviewHost } from "../../frame/Preview/PreviewHost"
import type { PreviewBookHandle } from "../../shelf/PreviewBook/PreviewBook"
import { getSession } from "../../demo/session"
import { BOOK, FOCUS } from "../../book/demo/book"
import { type CarryFrom, type CarryStart, useCarry } from "../../book/demo/useCarry"
import { bookId, coverGone, withMissingCover } from "../../book/demo/missing"
import { coverOn, trayOf } from "../../book/demo/trayOf"
import { useMissingReview } from "../../book/demo/useMissingReview"
import { Carried } from "../../book/Carried/Carried"
import { MissingReview } from "../../book/MissingReview/MissingReview"
import { RemovePhotosDialog } from "../../book/RemovePhotosDialog/RemovePhotosDialog"
import { CoverOpenContext } from "../../book/FlatplanCell/coverOpen"
import { CoverTipContext } from "../../book/FlatplanCell/coverTip"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import type { FinishProps } from "../../frame/FinishButton/FinishButton"
import type { FrameMode } from "../../frame/demo/state"
import "../../frame/Table/Table.css"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import "../../frame/TopBar/WindowScenario.css"
import { Tray } from "../../frame/Tray/Tray"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { isStill } from "../../start/demo/state"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { usePhotoTrouble } from "../../ui/Picture/usePhotoTrouble"
import { CoverBar } from "../CoverBar/CoverBar"
import type { CoverTextSlot } from "../CoverFace/CoverFace"
import { CoverPhoto } from "../CoverPhoto/CoverPhoto"
import { CoverPhotoSlot } from "../CoverPhoto/slot"
import { type PhotoStart, useCoverPhoto } from "../CoverPhoto/useCoverPhoto"
import { CoverSet } from "../CoverSet/CoverSet"
import { CoverText } from "../CoverText/CoverText"
import { EndpaperBar } from "../EndpaperBar/EndpaperBar"
import { EndpaperImage, EndpaperSelection } from "../EndpaperPhoto/EndpaperPhoto"
import {
  type EndpaperPhotoStart,
  type Endpapers,
  endpaperPhotoOf,
  laid,
  shownOn,
  useEndpaperPhoto,
} from "../EndpaperPhoto/useEndpaperPhoto"
import { EndpaperSheet, type EndpaperSide } from "../EndpaperSheet/EndpaperSheet"
import type { SpinePlace } from "../SpineField/Spine"
import { type Cover, coverAt, coverFixed, coverOf } from "./cover"
import { CoverContext, KeepCoverContext, OpeningToastContext } from "./coverContext"
import { coverNote } from "./coverNote"
import { fontToast } from "./fontWords"
import { EndpaperOpenContext } from "./endpaperOpen"
import {
  type AddedFont,
  BookFontsContext,
  type FontFoot,
  fontStep,
  useBookFaces,
  withAdded,
  withFont,
} from "./fonts"
import { atOf, type CoverBook, coverBookOf, wholeOf } from "../../demo/joinsCover"
import { useWalk } from "../../demo/walk"
import { lightText, type TextPlace, type TextStart, useCoverText, withTextStart } from "./text"

/** A scenario that starts on the Cover screen: the book's page count (110 by default), the Title font list open
 *  (CV02) and, for CV20 and CV21, the frame in a window of that size on the stage. Later items add the text and the
 *  photo (C5, C7), the shop (C14). */
export interface CoverStart {
  view: "cover"
  pages?: number
  fontList?: boolean
  window?: { width: number; height: number }
  /** The text places' start (C5: CV13–CV16, CV36; C6: the spine, CV17, CV44, CV45). */
  text?: TextStart
  /** The cover's colour picked in the bar before the scenario's still (rd-cover-2 2: a dark book). */
  colour?: string
  /** The book's added fonts (C16: CV24, CV25). */
  fonts?: FontStart
  /** The cover's photo selected, `Replace` on, or just removed (C7: CV05–CV07, CV46). */
  photo?: PhotoStart
  /** A tray photo carried, held still over the front (C8: CV08). */
  carry?: true
  /** A text place with the keyboard's focus at the start (rd-cover-2 CV43: the back's text on a dark book). */
  focus?: TextPlace
}

/** Fonts added to the book from files before the scenario's still, and the one the title was then set in (one step
 *  of the top bar's history). */
export interface FontStart {
  added: readonly AddedFont[]
  title?: string
  /** A file being read that does not end (C17: CV22, CV23). */
  adding?: string
  /** What the list says at its foot (C17: CV26). */
  foot?: FontFoot
  /** A chosen file refused in the open list (C18: CV27–CV29). */
  refused?: FontFoot
  /** The toast of a file refused after the list closed, standing at the start (C18: CV30). */
  toast?: string
  /** The book opens on the whole book now: a title font that did not load says so in the opening toast (C20: CV34). */
  opens?: true
}

/** A scenario that starts on an Endpaper screen (C9): its side, the book's colour (a pick in the Cover bar; the
 *  book's green by default) and the switch `Same on back endpaper` (on by default). */
export interface EndpaperStart {
  view: "endpaper"
  side: EndpaperSide
  colour?: string
  same?: boolean
  /** The sample photo laid across the sheet (C10: EP02 selected, EP03, EP06 just removed). */
  photo?: EndpaperPhotoStart
  /** The sample photo carried from the tray, held still over the sheet (C10: EP05). */
  carry?: true
}

/** rd-book's whole book or spread, for a book of another colour (EP11: the bar's colour picked), or with the sample
 *  photo laid on the front endpaper (C10: EP08; on the back too while `same` is on, the default). */
export type BookAt = BookStart & {
  colour?: string
  fonts?: FontStart
  endpaper?: { same?: boolean }
  /** The Cover cell drawn under the pointer with its font note's tooltip open (C22: CV50). */
  tip?: true
}

/** The photo the scenarios lay across an endpaper: the tray's first unplaced photo, 88 (Designer Spec rd-demo-book
 *  1.3; Studio `34b`, `35` laid an unplaced one). */
const SAMPLE_END = SAMPLE_PHOTOS.find((p) => p.id === "88")

/** The endpapers a scenario starts with: the switch, and the sample photo where it lies. */
function endsAt(start: CoverDemoStart): Endpapers {
  const plain: Endpapers = { front: null, back: null, same: true }
  if (start.view === "cover") return plain
  const photo = SAMPLE_END ? endpaperPhotoOf(SAMPLE_END) : null
  if (start.view === "endpaper") {
    const ends = { ...plain, same: start.same ?? true }
    return start.photo ? laid(ends, start.side, photo) : ends
  }
  if (!start.endpaper) return plain
  return laid({ ...plain, same: start.endpaper.same ?? true }, "front", photo)
}

/** The status line while a tray photo is carried on an Endpaper screen (hand-off rd-cover 4.5). */
export const OVER_ENDPAPER = "Drop on the endpaper to lay the photo across it"

/** The status line while a tray photo is carried on the Cover screen (hand-off rd-cover 4.3), and on a *Type only*
 *  cover, whose front takes no photo (Designer spec rd-cover 4.2). */
export const OVER_FRONT = "Drop on the front to make it the cover’s photo"
export const TYPE_ONLY = "Type only has no photo. Pick another design to add one"

/** The front of the cover on the table: the Cover screen's one place for a tray photo (C8). */
const FRONT = '.pk-coverset-face[data-face="front"]'
/** A selector nothing matches: *Type only* has no place, so a drop goes back to the tray. */
const NOWHERE = ":not(*)"

/** The sample photo carried in the scenarios (the endpaper's, 88). */
const HELD: CarryStart = { from: { kind: "tray", ids: ["88"] }, over: "place" }

export type CoverDemoStart = BookAt | CoverStart | EndpaperStart

const NO_FONTS: readonly AddedFont[] = []

/** The whole book a Back from the Cover or an Endpaper screen returns to. */
const WHOLE_BOOK: BookStart = { mode: "arrange", view: "book", spread: FOCUS }

/** What the demo shows: the whole book (or a spread in it), the Cover screen, an Endpaper screen. A new `n` starts
 *  rd-book's frame afresh. */
type Screen = { view: "book"; start: BookStart; n: number } | { view: "cover" } | { view: "endpaper"; side: EndpaperSide }

interface CoverFrameProps {
  /** The top bar's title, size and pages, the spine's shop. */
  book: CoverBook
  cover: Cover
  onCover: (cover: Cover) => void
  fontList: boolean
  onBack: () => void
  text?: TextStart
  fonts?: FontStart
  photo?: PhotoStart
  carry?: CarryStart
  focus?: TextPlace
  onNext: () => void
  /** The bar's Finish as the demo's Finish sheet holds it (rd-demo X9); none outside the demo. */
  finish?: FinishProps
  /** The bar's mode switch in the demo's walk (`designOf`); none outside the demo. */
  onMode?: (mode: FrameMode) => void
}

/** The Cover screen in rd-frame's frame: the top bar with `Whole book`, the cover and its bar on the table, the
 *  cover's tray (no `Fill empty frames`). The frame's view is `cover`; the top bar's way back is a spread's. A design
 *  or a colour picked keeps the title font; a colour keeps the design (the Studio's `E.setCover`). A tray photo
 *  carried over the front lights it and, dropped, is the cover's photo (C8); *Type only* takes none. */
function CoverFrame(props: CoverFrameProps) {
  const { book, cover, onCover, fontList, onBack, onNext, text, fonts, photo, focus, finish, onMode } = props
  const [note, setNote] = useState<HTMLSpanElement | null>(null)
  // the scenario's keyboard focus on a text place (CV43), once, as a Tab would leave it; the set is laid out from the
  // table's measure, so the place comes a few frames after the frame
  useEffect(() => {
    if (!focus) return
    let frames = 0
    let raf = 0
    const tick = () => {
      const el = document.querySelector<HTMLElement>(`.pk-coverset .pk-covertext[data-place="${focus}"]`)
      if (el) el.focus()
      else if (frames++ < 120) raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(raf)
    }
  }, [focus])
  // a pick keeps the texts typed (C5), the spine's own text (C6), the title font and the book's added fonts (C16)
  const keep = (next: Cover): Cover => {
    const texts = {
      ...next,
      title: cover.title,
      back: cover.back,
      ...(cover.spine !== undefined ? { spine: cover.spine } : {}),
      ...(cover.fonts ? { fonts: cover.fonts } : {}),
      ...(cover.photoState ? { photoState: cover.photoState } : {}),
      ...(cover.removed ? { removed: cover.removed } : {}),
      // the photo replaced and its crop (C7)
      photo: cover.photo,
      ...(cover.crop ? { crop: cover.crop } : {}),
    }
    return cover.font ? { ...texts, font: cover.font } : texts
  }
  // the text places (C5): the draft drawn on the faces, its keep / Esc, one step of the top bar's Undo; the
  // scenario's title set in an added font is a step of the same history (C16)
  const t = useCoverText(cover, onCover, text, fonts?.title ? [fontStep(undefined, fonts.title)] : [])
  // a font file refused after the list closed: a plain toast with the triangle, above the bar (C18); a still keeps
  // the scenario's toast standing
  const [queue] = useState(() => new ToastQueue(isStill() ? { timeout: Infinity } : {}))
  usePhotoTrouble(queue)
  const toast = useCallback((text: string) => queue.add({ text, mark: "triangle" }), [queue])
  useEffect(() => {
    if (fonts?.toast) toast(fonts.toast)
  }, [fonts?.toast, toast])
  const trayH = useTrayHeight("arrange")
  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.spread)}px` } as CSSProperties
  // the cover's photo selected, cropped, replaced, removed (C7): steps of the same history
  const p = useCoverPhoto({ cover, onCover, record: t.record, undo: t.undo, queue, start: photo })
  // the cover's missing file is the tray's `1 missing`, its review lists it as `cover` (rd-cover 4.2, M232); relinked
  // the photo is back, removed its place is bare (as the whole book's review: not a step of the history)
  const gone = coverGone(cover)
  const rev = useMissingReview(undefined, BOOK, queue, gone, (fix) => {
    onCover(coverFixed(cover, fix))
  })
  // its file removed from the book (here, or in the whole book's review) leaves the tray too; the cover keeps it, so
  // the whole book empties its frames (M237)
  // the cover's photo is placed while the cover shows it (`trayOf`, hand-off rd-demo-book 4.8): `Remove` puts it back
  // in the tray, `87 of 91 placed`
  const removed = cover.removed
  const on = coverOn(cover)
  const tray = useMemo(
    () =>
      withMissingCover(
        trayOf(BOOK, on).filter((s) => bookId(s.id) !== removed),
        gone,
      ),
    [gone, removed, on],
  )
  const choose = (id: string) => {
    const tile = SAMPLE_PHOTOS.find((s) => s.id === id)
    if (tile) p.replace(tile)
  }
  // a tray photo carried to the front (C8): dropped, it replaces the cover's photo, one step of the same history
  const typeOnly = cover.design === "C"
  const carry = useCarry(props.carry, {
    photosOf: (from: CarryFrom) => {
      const first = from.kind === "tray" ? SAMPLE_PHOTOS.find((s) => s.id === from.ids[0]) : undefined
      return first ? { photos: [{ src: first.src }], ratio: first.ratio } : null
    },
    onLift: p.letGo,
    onDrop: () => undefined,
    place: {
      selector: typeOnly ? NOWHERE : FRONT,
      sentence: typeOnly ? TYPE_ONLY : OVER_FRONT,
      onDrop: (ids) => {
        choose(ids[0] ?? "")
      },
    },
  })
  const hand = carry.hand
  const place: CoverTextSlot = (p, value, lines) => (
    <CoverText
      place={p}
      text={value}
      lines={lines}
      typing={t.typing?.place === p}
      light={lightText(t.shown, p)}
      defaultHover={t.hover === p}
      defaultPicked={t.picked}
      onBegin={() => {
        t.begin(p)
      }}
      onDraft={t.draft}
      onKeep={() => {
        t.keep()
      }}
      onRestore={t.restore}
    />
  )
  // the spine typed in its field (C6): the same draft, keep, Esc and Undo
  const spine: SpinePlace = {
    typing: t.typing?.place === "spine",
    light: lightText(t.shown, "spine"),
    defaultHover: t.hover === "spine",
    onBegin: () => {
      t.begin("spine")
    },
    onDraft: t.draft,
    onDone: (text) => {
      if (text === null) t.restore()
      else t.keep(text)
    },
  }
  return (
    <EditorFrame
      mode="arrange"
      view="cover"
      bar={
        <BarStartContext.Provider value={{ saving: t.bar.version ? "unsaved" : "saved", history: t.bar.history }}>
          <TopBar
            key={t.bar.version}
            view="spread"
            mode="arrange"
            title={book.title}
            size={book.size}
            pages={book.pages}
            onBack={onBack}
            onMode={onMode}
            finish={finish}
          />
        </BarStartContext.Provider>
      }
      table={
        <>
          <CoverPhotoSlot.Provider value={<CoverPhoto cover={t.shown} photo={p} />}>
            <CoverSet cover={t.shown} pages={book.pages} shop={book.shop} noteRef={setNote} text={place} spine={spine} />
          </CoverPhotoSlot.Provider>
          <BookFontsContext.Provider value={cover.fonts ?? NO_FONTS}>
            <CoverBar
              cover={cover}
              note={note}
              defaultFontsOpen={fontList}
              onNext={onNext}
              onDesign={(design) => {
                onCover(keep(coverOf(design, cover.colour)))
              }}
              onColour={(colour) => {
                onCover(keep(coverOf(cover.design, colour)))
              }}
              onFont={(font) => {
                onCover({ ...cover, font })
              }}
              adding={fonts?.adding}
              foot={fonts?.foot}
              refused={fonts?.refused}
              onToast={toast}
              onAddFont={(font, name, setTitle) => {
                // a font from a file joins the book; the title set in it is one step of Undo (C17)
                const next = font ? { ...cover, fonts: withAdded(cover.fonts ?? [], font) } : cover
                if (!setTitle || name === cover.font) {
                  onCover(next)
                  return
                }
                t.record(fontStep(cover.font, name))
                onCover({ ...next, font: name })
              }}
            />
          </BookFontsContext.Provider>
          {carry.status ? (
            // rd-frame's status line at the table's top centre (frame/Table's place, 12 px down)
            <span style={{ display: "contents", "--pk-status-top": "12px" } as CSSProperties}>
              <StatusLine
                key={carry.status.id}
                className={carry.status.out ? "pk-table-status is-out" : "pk-table-status"}
              >
                {carry.status.text}
              </StatusLine>
            </span>
          ) : null}
          {/* the toasts' column is portalled to the window's body */}
          <ToastRegion queue={queue} style={region} />
          <RemovePhotosDialog {...rev.dialog(BOOK)} />
          {hand ? (
            <Carried
              photos={hand.photos}
              x={hand.x}
              y={hand.y}
              width={hand.width}
              height={hand.height}
              grow={hand.grow}
              back={hand.back}
              onBack={carry.settled}
            />
          ) : null}
        </>
      }
      tray={
        <Tray
          photos={tray}
          folder={SAMPLE_BOOK.folder}
          cover
          onChoose={p.selected && p.on === "replace" ? choose : undefined}
          onCarry={(e, ids, tile) => {
            carry.press(e, { kind: "tray", ids }, tile)
          }}
          sources={hand?.from.kind === "tray" ? hand.from.ids : undefined}
          missingReview={<MissingReview {...rev.review(BOOK)} />}
          missingOpen={rev.open}
          onMissingOpen={rev.setOpen}
        />
      }
    />
  )
}

interface EndpaperFrameProps {
  side: EndpaperSide
  book: CoverBook
  colour: string
  /** The book id of the cover's photo, `null` with its place bare (`coverOn`): the tray counts it as placed. */
  coverOn: string | null
  ends: Endpapers
  onEnds: (ends: Endpapers) => void
  photo?: EndpaperPhotoStart
  carry?: CarryStart
  onBack: () => void
  onPrevious: () => void
  onNext?: () => void
  /** The bar's Finish as the demo's Finish sheet holds it (rd-demo X9); none outside the demo. */
  finish?: FinishProps
  /** The bar's mode switch in the demo's walk (`designOf`); none outside the demo. */
  onMode?: (mode: FrameMode) => void
}

/** An Endpaper screen in rd-frame's frame (Studio `34`, `34b`; hand-off rd-cover 4.5): a spread-level screen with
 *  `Whole book`, the sheet on the table, its one bar, the Cover's tray. The back endpaper is the same screen with
 *  its own notes and the switch's words; while the switch is on it shows the front's sheet. A tray photo carried
 *  over the sheet lights it and lies across it when dropped (C10); a click selects it (`34b`). */
function EndpaperFrame(props: EndpaperFrameProps) {
  const { side, book, colour, ends, onEnds, onBack, onPrevious, onNext, finish, onMode } = props
  const [queue] = useState(() => new ToastQueue(isStill() ? { timeout: Infinity } : {}))
  usePhotoTrouble(queue)
  const trayH = useTrayHeight("arrange")
  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.spread)}px` } as CSSProperties
  const p = useEndpaperPhoto({ side, ends, onEnds, queue, start: props.photo })
  const tray = useMemo(() => trayOf(BOOK, props.coverOn), [props.coverOn])
  const tileOf = (id: string) => SAMPLE_PHOTOS.find((t) => t.id === id)
  const carry = useCarry(props.carry, {
    photosOf: (from: CarryFrom) => {
      const first = from.kind === "tray" ? tileOf(from.ids[0] ?? "") : undefined
      return first ? { photos: [{ src: first.src }], ratio: first.ratio } : null
    },
    onLift: p.letGo,
    onDrop: () => undefined,
    place: {
      selector: ".pk-endsheet-paper",
      sentence: OVER_ENDPAPER,
      onDrop: (ids) => {
        const tile = tileOf(ids[0] ?? "")
        if (tile) onEnds(laid(ends, side, endpaperPhotoOf(tile)))
      },
    },
  })
  const hand = carry.hand
  const choose = (id: string) => {
    const tile = tileOf(id)
    if (tile) p.replace(tile)
  }
  return (
    <EditorFrame
      mode="arrange"
      view="spread"
      bar={
        <TopBar
          view="spread"
          mode="arrange"
          title={book.title}
          size={book.size}
          pages={book.pages}
          onBack={onBack}
          onMode={onMode}
          finish={finish}
        />
      }
      table={
        <>
          <EndpaperSheet
            side={side}
            colour={colour}
            photo={p.photo ? <EndpaperImage photo={p.photo} /> : undefined}
            selection={<EndpaperSelection photo={p} />}
            onSelect={p.select}
          />
          <EndpaperBar
            side={side}
            same={ends.same}
            onSame={(same) => {
              onEnds({ ...ends, same })
            }}
            onPrevious={onPrevious}
            onNext={onNext}
          />
          {carry.status ? (
            // rd-frame's status line at the table's top centre (frame/Table's place, 12 px down)
            <span style={{ display: "contents", "--pk-status-top": "12px" } as CSSProperties}>
              <StatusLine
                key={carry.status.id}
                className={carry.status.out ? "pk-table-status is-out" : "pk-table-status"}
              >
                {carry.status.text}
              </StatusLine>
            </span>
          ) : null}
          {/* the toasts' column is portalled to the window's body */}
          <ToastRegion queue={queue} style={region} />
          {hand ? (
            <Carried
              photos={hand.photos}
              x={hand.x}
              y={hand.y}
              width={hand.width}
              height={hand.height}
              grow={hand.grow}
              back={hand.back}
              onBack={carry.settled}
            />
          ) : null}
        </>
      }
      tray={
        <Tray
          photos={tray}
          folder={SAMPLE_BOOK.folder}
          cover
          onChoose={p.selected && p.on === "replace" ? choose : undefined}
          onCarry={(e, ids, tile) => {
            carry.press(e, { kind: "tray", ids }, tile)
          }}
          sources={hand?.from.kind === "tray" ? hand.from.ids : undefined}
        />
      }
    />
  )
}

/** A frame of the demo's walk whose bar's Preview opens rd-shelf's Preview book of the session's book over it, its
 *  `Open the book` the reader (as rd-book's frame has it, rd-demo 4.3, M228): the Cover and Endpaper screens and an
 *  open master. */
export function WalkPreview({ title, children }: { title: string; children: ReactNode }) {
  const preview = useRef<PreviewBookHandle>(null)
  return (
    <PreviewHost
      title={title}
      book={<SessionPreview open={getSession().open} ref={preview} />}
      onOpenBook={() => preview.current?.open()}
    >
      {children}
    </PreviewHost>
  )
}

/** The Finish sheet's hold on rd-book's frame (rd-demo X9): the bar's Finish button and the sheet's toasts, passed
 *  through to `BookDemo` as they are. */
export interface CoverDemoFinish {
  finish?: FinishProps
  toasts?: ToastQueue
}

/** The stage's demo: rd-book's whole book whose Cover and Back cover cells open the Cover screen (a click or Enter)
 *  and whose Endpaper cells open the Endpaper screens (a click), and those screens, whose `Whole book` returns to it.
 *  The pager runs Cover, Front endpaper, 1–2 … the last pages, Back endpaper (spec 4.5). The cover (design, colour,
 *  title font) is the demo's; its colour is the book's, so the endpapers' tint follows it (rd-cover-2 2).
 *  In the demo's walk (rd-demo X7) the book, its cover, size, pages and shop are the session's: every move between
 *  the whole book, a spread, the Cover and an Endpaper screen is the walk's `at`, every change of the cover its
 *  `keepBook`, and Back from the Cover or an Endpaper screen is the session's whole book. */
export function CoverDemo({ start, finish, toasts }: { start: CoverDemoStart } & CoverDemoFinish) {
  const walk = useWalk()
  const open = walk?.session.open ?? null
  const book: BookStart = start.view === "cover" || start.view === "endpaper" ? WHOLE_BOOK : start
  // where Back from the Cover or an Endpaper screen leads: in the walk the session's whole book as it is now
  const back: BookStart = open ? { ...WHOLE_BOOK, book: wholeOf(open) } : book
  const [screen, setShown] = useState<Screen>(
    start.view === "cover" || start.view === "endpaper"
      ? start.view === "cover"
        ? { view: "cover" }
        : { view: "endpaper", side: start.side }
      : { view: "book", start: book, n: 0 },
  )
  // the scenario's photo start (selected, removed, carried) is the first screen's only, not a later visit's
  const [first] = useState(screen)
  const fresh = start.view === "endpaper" && screen === first ? start : null
  // every move tells the walk where the book stands (the strip's select and the address follow)
  const setScreen = useCallback(
    (next: Screen) => {
      setShown(next)
      walk?.at(atOf(next))
    },
    [walk],
  )
  const [cover, setCover] = useState<Cover>(() => {
    if (open) return open.cover
    const picked = coverAt(start)
    if (start.view === "endpaper") return picked
    const fonts = start.fonts
    const texts = start.view === "cover" ? withTextStart(picked, start.text) : picked
    return fonts ? withFont({ ...texts, fonts: fonts.added }, fonts.title) : texts
  })
  // C20: a book that opens on the whole book with its title font not loaded says so once; `Show` opens the Cover
  // with the Title font list open. Leaving the whole book by any way ends it: no second toast on coming back
  const [opening, setOpening] = useState(start.view !== "cover" && start.view !== "endpaper" && !!start.fonts?.opens)
  const [listOpen, setListOpen] = useState(false)
  const lost = coverNote(cover)?.lost
  const openingToast = useMemo(
    () =>
      opening && lost
        ? fontToast(lost, () => {
            setOpening(false)
            setListOpen(true)
            setScreen({ view: "cover" })
          })
        : null,
    [opening, lost, setScreen],
  )
  // the faces of the book's added fonts, for every screen that draws the cover (C16)
  useBookFaces(cover.fonts)
  // both endpapers' photos and the switch `Same on back endpaper` (C9, C10)
  const [ends, setEnds] = useState<Endpapers>(() => endsAt(start))
  const facts = coverBookOf(
    open,
    start.view === "cover" ? (start.pages ?? SAMPLE_BOOK.pages) : SAMPLE_BOOK.pages,
  )
  // a change of the cover (design, colour, font, texts, photo) is the session's book's in the walk
  const keepCover = (next: Cover) => {
    setCover(next)
    walk?.keepBook({ cover: next })
  }
  const spreads = (back.book ?? BOOK).spreads.length
  const toBook = (at: BookStart = back) => {
    setScreen({ view: "book", start: at, n: screen.view === "book" ? screen.n + 1 : 0 })
  }
  const toSpread = (spread: number) => {
    toBook({ mode: "arrange", view: "spread", spread, wholeBook: true, ...(back.book ? { book: back.book } : {}) })
  }
  const toEndpaper = (side: EndpaperSide) => {
    setOpening(false)
    setScreen({ view: "endpaper", side })
  }
  // in the walk the Cover and Endpaper bars' `Design` opens the spread next to the screen in Design (the cover in
  // Design has no frame and no inspector, rd-design 4.9); that spread's `Arrange` is the walk's. Outside, no switch
  const designOf = (spread: number) =>
    walk
      ? (mode: FrameMode) => {
          if (mode === "design") walk.at({ view: "spread", mode: "design", spread })
        }
      : undefined
  let frame: ReactNode
  if (screen.view === "cover") {
    frame = (
      <CoverFrame
        book={facts}
        cover={cover}
        onCover={keepCover}
        fontList={(start.view === "cover" && start.fontList === true) || listOpen}
        text={start.view === "cover" ? start.text : undefined}
        fonts={start.view === "cover" ? start.fonts : undefined}
        photo={start.view === "cover" ? start.photo : undefined}
        carry={start.view === "cover" && start.carry && screen === first ? HELD : undefined}
        focus={start.view === "cover" && screen === first ? start.focus : undefined}
        onBack={() => {
          toBook()
        }}
        onNext={() => {
          toEndpaper("front")
        }}
        onMode={designOf(0)}
        finish={finish}
      />
    )
  } else if (screen.view === "endpaper") {
    const front = screen.side === "front"
    frame = (
      <EndpaperFrame
        key={screen.side}
        side={screen.side}
        book={facts}
        colour={cover.colour}
        coverOn={coverOn(cover)}
        ends={ends}
        onEnds={setEnds}
        photo={fresh ? fresh.photo : undefined}
        carry={fresh?.carry ? HELD : undefined}
        onBack={() => {
          toBook()
        }}
        onPrevious={() => {
          if (front) setScreen({ view: "cover" })
          else toSpread(spreads - 1)
        }}
        onNext={
          front
            ? () => {
                toSpread(0)
              }
            : undefined
        }
        onMode={designOf(front ? 0 : spreads - 1)}
        finish={finish}
      />
    )
  } else {
    frame = (
      <CoverContext.Provider value={cover}>
        <KeepCoverContext.Provider value={keepCover}>
        <CoverOpenContext.Provider
          value={() => {
            setOpening(false)
            setListOpen(false)
            setScreen({ view: "cover" })
          }}
        >
          <EndpaperOpenContext.Provider
            value={{
              colour: cover.colour,
              open: toEndpaper,
              photos: { front: ends.front, back: shownOn(ends, "back") },
            }}
          >
            <OpeningToastContext.Provider value={openingToast}>
              <CoverTipContext.Provider
                value={start.view !== "cover" && start.view !== "endpaper" && !!start.tip && screen === first}
              >
                <BookDemo key={screen.n} start={screen.start} finish={finish} toasts={toasts} />
              </CoverTipContext.Provider>
            </OpeningToastContext.Provider>
          </EndpaperOpenContext.Provider>
        </CoverOpenContext.Provider>
        </KeepCoverContext.Provider>
      </CoverContext.Provider>
    )
  }
  // in the walk the Cover and Endpaper bars' Preview opens the session's book over the frame, as Arrange's does
  // (the whole book's frame, rd-book's, has its own host)
  if (walk && screen.view !== "book") frame = <WalkPreview title={facts.title}>{frame}</WalkPreview>
  const win = start.view === "cover" ? start.window : undefined
  if (!win) return frame
  return (
    <div className="pk-frame-stage">
      <div className="pk-frame-win" style={{ width: win.width, height: win.height }} data-width={win.width}>
        {frame}
      </div>
    </div>
  )
}
