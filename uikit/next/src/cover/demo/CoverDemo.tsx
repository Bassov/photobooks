import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useState } from "react"
import { BookDemo, type BookStart } from "../../book/demo/BookDemo"
import { BOOK, FOCUS } from "../../book/demo/book"
import { CoverOpenContext } from "../../book/FlatplanCell/coverOpen"
import { EditorFrame } from "../../frame/EditorFrame/EditorFrame"
import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { BarStartContext } from "../../frame/TopBar/barDemo"
import { TopBar } from "../../frame/TopBar/TopBar"
import "../../frame/TopBar/WindowScenario.css"
import { Tray } from "../../frame/Tray/Tray"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { isStill } from "../../start/demo/state"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { CoverBar } from "../CoverBar/CoverBar"
import type { CoverTextSlot } from "../CoverFace/CoverFace"
import { CoverPhoto } from "../CoverPhoto/CoverPhoto"
import { CoverPhotoSlot } from "../CoverPhoto/slot"
import { type PhotoStart, useCoverPhoto } from "../CoverPhoto/useCoverPhoto"
import { CoverSet } from "../CoverSet/CoverSet"
import { CoverText } from "../CoverText/CoverText"
import { EndpaperBar } from "../EndpaperBar/EndpaperBar"
import { EndpaperSheet, type EndpaperSide } from "../EndpaperSheet/EndpaperSheet"
import type { SpinePlace } from "../SpineField/Spine"
import { type Cover, coverAt, coverOf } from "./cover"
import { CoverContext, OpeningToastContext } from "./coverContext"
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
import { GENERIC } from "./shops"
import { lightText, type TextStart, useCoverText, withTextStart } from "./text"

/** A scenario that starts on the Cover screen: the book's page count (26 by default), the Title font list open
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
}

/** rd-book's whole book or spread, for a book of another colour (EP11: the bar's colour picked). */
export type BookAt = BookStart & { colour?: string; fonts?: FontStart }

export type CoverDemoStart = BookAt | CoverStart | EndpaperStart

const NO_FONTS: readonly AddedFont[] = []

/** The whole book a Back from the Cover or an Endpaper screen returns to. */
const WHOLE_BOOK: BookStart = { mode: "arrange", view: "book", spread: FOCUS }

/** What the demo shows: the whole book (or a spread in it), the Cover screen, an Endpaper screen. A new `n` starts
 *  rd-book's frame afresh. */
type Screen = { view: "book"; start: BookStart; n: number } | { view: "cover" } | { view: "endpaper"; side: EndpaperSide }

interface CoverFrameProps {
  pages: number
  cover: Cover
  onCover: (cover: Cover) => void
  fontList: boolean
  onBack: () => void
  text?: TextStart
  fonts?: FontStart
  photo?: PhotoStart
  onNext: () => void
}

/** The Cover screen in rd-frame's frame: the top bar with `Whole book`, the cover and its bar on the table, the
 *  cover's tray (no `Fill empty frames`). The frame's view is `cover`; the top bar's way back is a spread's. A design
 *  or a colour picked keeps the title font; a colour keeps the design (the Studio's `E.setCover`). */
function CoverFrame({ pages, cover, onCover, fontList, onBack, onNext, text, fonts, photo }: CoverFrameProps) {
  const [note, setNote] = useState<HTMLSpanElement | null>(null)
  // a pick keeps the texts typed (C5), the spine's own text (C6), the title font and the book's added fonts (C16)
  const keep = (next: Cover): Cover => {
    const texts = {
      ...next,
      title: cover.title,
      back: cover.back,
      ...(cover.spine !== undefined ? { spine: cover.spine } : {}),
      ...(cover.fonts ? { fonts: cover.fonts } : {}),
      ...(cover.photoState ? { photoState: cover.photoState } : {}),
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
  const toast = useCallback((text: string) => queue.add({ text, mark: "triangle" }), [queue])
  useEffect(() => {
    if (fonts?.toast) toast(fonts.toast)
  }, [fonts?.toast, toast])
  const trayH = useTrayHeight("arrange")
  const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.spread)}px` } as CSSProperties
  // the cover's photo selected, cropped, replaced, removed (C7): steps of the same history
  const p = useCoverPhoto({ cover, onCover, record: t.record, undo: t.undo, queue, start: photo })
  const choose = (id: string) => {
    const tile = SAMPLE_PHOTOS.find((s) => s.id === id)
    if (tile) p.replace(tile)
  }
  const place: CoverTextSlot = (p, value, lines) => (
    <CoverText
      place={p}
      text={value}
      lines={lines}
      typing={t.typing?.place === p}
      light={lightText(t.shown, p)}
      defaultHover={t.hover === p}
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
            title={SAMPLE_BOOK.title}
            size={SAMPLE_BOOK.size}
            pages={pages}
            onBack={onBack}
          />
        </BarStartContext.Provider>
      }
      table={
        <>
          <CoverPhotoSlot.Provider value={<CoverPhoto cover={t.shown} photo={p} />}>
            <CoverSet cover={t.shown} pages={pages} shop={GENERIC} noteRef={setNote} text={place} spine={spine} />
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
          {/* the toasts' column is portalled to the window's body */}
          <ToastRegion queue={queue} style={region} />
        </>
      }
      tray={
        <Tray
          photos={SAMPLE_PHOTOS}
          folder={SAMPLE_BOOK.folder}
          cover
          onChoose={p.selected && p.on === "replace" ? choose : undefined}
        />
      }
    />
  )
}

interface EndpaperFrameProps {
  side: EndpaperSide
  pages: number
  colour: string
  same: boolean
  onSame: (same: boolean) => void
  onBack: () => void
  onPrevious: () => void
  onNext?: () => void
}

/** An Endpaper screen in rd-frame's frame (Studio `34`; hand-off rd-cover 4.5): a spread-level screen with
 *  `Whole book`, the sheet on the table, its one bar, the Cover's tray. The back endpaper is the same screen with
 *  its own notes and the switch's words; while the switch is on it shows the front's sheet (both plain until C10
 *  brings the photo). */
function EndpaperFrame({ side, pages, colour, same, onSame, onBack, onPrevious, onNext }: EndpaperFrameProps) {
  return (
    <EditorFrame
      mode="arrange"
      view="spread"
      bar={
        <TopBar
          view="spread"
          mode="arrange"
          title={SAMPLE_BOOK.title}
          size={SAMPLE_BOOK.size}
          pages={pages}
          onBack={onBack}
        />
      }
      table={
        <>
          <EndpaperSheet side={side} colour={colour} />
          <EndpaperBar side={side} same={same} onSame={onSame} onPrevious={onPrevious} onNext={onNext} />
        </>
      }
      tray={<Tray photos={SAMPLE_PHOTOS} folder={SAMPLE_BOOK.folder} cover />}
    />
  )
}

/** The stage's demo: rd-book's whole book whose Cover and Back cover cells open the Cover screen (a click or Enter)
 *  and whose Endpaper cells open the Endpaper screens (a click), and those screens, whose `Whole book` returns to it.
 *  The pager runs Cover, Front endpaper, 1–2 … the last pages, Back endpaper (spec 4.5). The cover (design, colour,
 *  title font) is the demo's; its colour is the book's, so the endpapers' tint follows it (rd-cover-2 2). */
export function CoverDemo({ start }: { start: CoverDemoStart }) {
  const book: BookStart = start.view === "cover" || start.view === "endpaper" ? WHOLE_BOOK : start
  const [screen, setScreen] = useState<Screen>(
    start.view === "cover" || start.view === "endpaper"
      ? start.view === "cover"
        ? { view: "cover" }
        : { view: "endpaper", side: start.side }
      : { view: "book", start: book, n: 0 },
  )
  const [cover, setCover] = useState<Cover>(() => {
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
    [opening, lost],
  )
  // the faces of the book's added fonts, for every screen that draws the cover (C16)
  useBookFaces(cover.fonts)
  const [same, setSame] = useState(start.view === "endpaper" ? (start.same ?? true) : true)
  const pages = start.view === "cover" ? (start.pages ?? SAMPLE_BOOK.pages) : SAMPLE_BOOK.pages
  const spreads = (book.book ?? BOOK).spreads.length
  const toBook = (at: BookStart = book) => {
    setScreen((s) => ({ view: "book", start: at, n: s.view === "book" ? s.n + 1 : 0 }))
  }
  const toSpread = (spread: number) => {
    toBook({ mode: "arrange", view: "spread", spread, wholeBook: true, ...(book.book ? { book: book.book } : {}) })
  }
  const toEndpaper = (side: EndpaperSide) => {
    setOpening(false)
    setScreen({ view: "endpaper", side })
  }
  let frame: ReactNode
  if (screen.view === "cover") {
    frame = (
      <CoverFrame
        pages={pages}
        cover={cover}
        onCover={setCover}
        fontList={(start.view === "cover" && start.fontList === true) || listOpen}
        text={start.view === "cover" ? start.text : undefined}
        fonts={start.view === "cover" ? start.fonts : undefined}
        photo={start.view === "cover" ? start.photo : undefined}
        onBack={() => {
          toBook()
        }}
        onNext={() => {
          toEndpaper("front")
        }}
      />
    )
  } else if (screen.view === "endpaper") {
    const front = screen.side === "front"
    frame = (
      <EndpaperFrame
        key={screen.side}
        side={screen.side}
        pages={pages}
        colour={cover.colour}
        same={same}
        onSame={setSame}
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
      />
    )
  } else {
    frame = (
      <CoverContext.Provider value={cover}>
        <CoverOpenContext.Provider
          value={() => {
            setOpening(false)
            setListOpen(false)
            setScreen({ view: "cover" })
          }}
        >
          <EndpaperOpenContext.Provider value={{ colour: cover.colour, open: toEndpaper }}>
            <OpeningToastContext.Provider value={openingToast}>
              <BookDemo key={screen.n} start={screen.start} />
            </OpeningToastContext.Provider>
          </EndpaperOpenContext.Provider>
        </CoverOpenContext.Provider>
      </CoverContext.Provider>
    )
  }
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
