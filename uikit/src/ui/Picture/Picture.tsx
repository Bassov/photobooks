import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ImgHTMLAttributes,
  type ReactNode,
} from "react"
import {
  failHeld,
  fades,
  forgetHeld,
  holdOf,
  note,
  round,
  stateOf,
  subscribe,
  under,
  type Arrival,
  type HoldRule,
} from "../../core/arrival"
import "./Picture.css"

interface Hold extends HoldRule {
  readonly force?: "mid" | undefined
  /** The addresses this hold failed (`failHeld`), forgotten when it leaves (`forgetHeld`). */
  readonly failed: Set<string>
}

const HoldContext = createContext<Hold | undefined>(undefined)

export interface PictureHoldProps extends HoldRule {
  /** A specimen's state for every picture inside (the components page's `A picture on its way`): `mid` holds each
   *  one half faded in, as `data-force="mid"` on the picture itself. A place draws its `Picture` itself, so this is
   *  how a specimen reaches it. */
  force?: "mid"
  children: ReactNode
}

/** A scenario's hold (Designer Spec rd-demo-book-1 2.3) around the places it draws: a picture in `late` is never
 *  asked; a picture in `fail` (or every one, `"all"`) is noted failed without a request, once. Ids are the book's
 *  (`"05"`), any width. When the hold leaves, the failures it forced are forgotten (a real one stays). */
export function PictureHold({ late, fail, force, children }: PictureHoldProps) {
  const [failed] = useState(() => new Set<string>())
  useEffect(() => () => forgetHeld(failed), [failed])
  const hold: Hold = {
    ...(late !== undefined && { late }),
    ...(fail !== undefined && { fail }),
    force,
    failed,
  }
  return <HoldContext.Provider value={hold}>{children}</HoldContext.Provider>
}

/** The ground of a place while its picture is on its way (Spec 1): the photo's `tone`, else the table. */
export const groundOf = (tone?: string): CSSProperties => ({ backgroundColor: tone ?? "var(--table)" })

export interface PictureProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src: string
  /** A specimen's state: `mid` holds the picture half faded in. */
  "data-force"?: "mid"
}

/** The app decoded `src` itself (a detached `Image`) before it hands it out: the picture is there, so a place
 *  swapped to it keeps the picture it showed under it until its own `<img>` has drawn it, and never fades. */
export function noteDecoded(src: string): void {
  note(src, "there")
}

/** The address each `<img>` was first committed with while asked (`Picture`'s ref): the "complete before the first
 *  paint" check runs once per element and address. */
const checked = new WeakMap<HTMLImageElement, string>()

const join = (base: string, extra: string | undefined) => (extra ? `${base} ${extra}` : base)

/* `last`: the picture this place showed (there) before a swap to an address already there. `pending`: such a
   picture, or a narrower file, lies under a picture there until this place's `<img>` has drawn it (complete in its
   ref, or its `load`): the browser may give the element its own copy of an already decoded file a frame later
   (Chromium 161), and that frame would show the ground. A swap to a picture still on its way keeps the fade over the
   narrower file (Spec 2.2). Only a pending place sets state when it draws, so a place at rest renders once. */
interface Shown {
  src: string
  still: boolean
  faded: boolean
  pending: boolean
  last: string | undefined
  /** The main `<img>`'s key. On a swap with `last` the element that drew it stays (it keeps its picture; a new
   *  element may get its own copy a frame late) and lies under under `lastKey`; the new address gets the other key. */
  key: "p" | "n"
  lastKey: "p" | "n"
}

interface Seen {
  state: Arrival | undefined
  underText: string
  /** The store's state of the address shown before, while a swap renders. */
  beforeState: string
}

function shownOf(src: string, seen: Seen, before: Shown | undefined): Shown {
  const there = seen.state === "there"
  const fresh = { src, still: there || !fades(), faded: false }
  const key = before?.key ?? "p"
  if (there && before && seen.beforeState === "there") {
    // the element that drew the picture before stays, under it
    return { ...fresh, pending: true, last: before.src, key: key === "p" ? "n" : "p", lastKey: key }
  }
  const last = there ? before?.last : undefined
  return {
    ...fresh,
    pending: there && (last !== undefined || seen.underText !== ""),
    last,
    key,
    lastKey: before?.lastKey ?? "n",
  }
}

/** What lies under the main picture: nothing once it is there, settled and drawn; else the narrower file, or the
 *  picture this place showed before (never under a failed one). */
const belowOf = (pic: Arrival | "wait", cur: Shown, underText: string): string | undefined =>
  pic === "there" && (cur.still || cur.faded) && !cur.pending
    ? undefined
    : underText || (pic === "failed" ? undefined : cur.last)

/** The `<img class="pk-pic">` of a place (Spec 2.2): `data-pic` `wait` / `there` / `failed`; it fades in over
 *  `--t-move` when its picture arrives, except a picture there at the first paint (`data-still`), or when `fades()`
 *  is false. While it waits, a narrower file of the same picture that is there lies under it (`.pk-pic-under`)
 *  until the fade ends. A held or failed picture is not asked (no `src`), so no broken sign or alt is painted. Every
 *  other `<img>` prop is passed on; the place draws its own ground (`groundOf`). */
export function Picture({ src, className, style, onLoad, onError, onTransitionEnd, ...rest }: PictureProps) {
  const rule = useContext(HoldContext)
  /* Every value of the store is read through the snapshot: the kit's React compiler memoizes a render's plain calls
     by their arguments. */
  const [shown, setShown] = useState<Shown>(() =>
    shownOf(src, { state: stateOf(src), underText: under(src) ?? "", beforeState: "" }, undefined),
  )
  const snap = useSyncExternalStore(subscribe, () =>
    [stateOf(src) ?? "", round(), under(src) ?? "", holdOf(src, rule) ?? "", stateOf(shown.src) ?? ""].join("\n"),
  )
  const [stateText = "", roundText, underText = "", heldText = "", beforeState = ""] = snap.split("\n")
  const state = stateText === "" ? undefined : (stateText as Arrival)
  const held = heldText === "" ? undefined : (heldText as "late" | "fail")
  let cur = shown
  if (shown.src !== src) {
    cur = shownOf(src, { state, underText, beforeState }, shown)
    setShown(cur)
  }
  const pending = cur.pending
  const drew = () => {
    if (pending) setShown((s) => (s.src === src && s.pending ? { ...s, pending: false } : s))
  }

  useEffect(() => {
    // `held` is "fail" only under a hold, so `rule` is there
    if (held === "fail" && rule) failHeld(src, rule.failed)
  }, [held, src, rule])

  const late = held === "late"
  const pic = late ? "wait" : state === "there" ? "there" : state === "failed" ? "failed" : "wait"
  const asked = !late && held !== "fail" && state !== "failed"
  const below = belowOf(pic, cur, underText)
  const main = useRef<HTMLImageElement | null>(null)

  /* A picture there whose fade never runs or is cancelled ends its fade, so the narrower file leaves (Spec 2.2: a
     place at rest holds one picture). A new element (the key after a failure, `retry`, a forced failure forgotten)
     noted there before its first style starts at opacity 1: no transition, so no `transitionend`. Two frames on, the
     element's style is computed; with no animation running, nothing is fading. React has no `transitioncancel`. */
  const settling = pic === "there" && !cur.still && !cur.faded
  useEffect(() => {
    const el = main.current
    if (!settling || !el) return
    const done = () => {
      setShown((s) => (s.src === src && !s.faded ? { ...s, faded: true } : s))
    }
    const cancelled = (e: TransitionEvent) => {
      if (e.target === el && e.propertyName === "opacity") done()
    }
    el.addEventListener("transitioncancel", cancelled)
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (typeof el.getAnimations === "function" && el.getAnimations().length === 0) done()
      })
    })
    return () => {
      el.removeEventListener("transitioncancel", cancelled)
      cancelAnimationFrame(frame)
    }
  }, [settling, src])

  /* A picture complete before the first paint (the memory cache) shows without the fade: the attributes are written
     on the element here, before the paint. Only at the element's first commit with this address: a later render can
     land after the file is in (`complete`) but before its `load` task, and that picture has been waiting on screen,
     so it fades. What the element was drawn with decides, not the store: two places given the same new address in
     one commit both render `wait`; the first one's ref notes it there, and the second, already complete, would
     otherwise keep `wait` (opacity 0) for a frame until the store's re-render reaches it. */
  const ref = (el: HTMLImageElement | null) => {
    main.current = el
    if (!el || !asked || checked.get(el) === src) return
    checked.set(el, src)
    const complete = el.complete && el.naturalWidth > 0
    if (complete) drew()
    if (el.dataset.pic === "there") return
    if (complete) {
      el.dataset.pic = "there"
      el.dataset.still = ""
      setShown((s) => (s.src === src && !s.still ? { ...s, still: true } : s))
      if (stateOf(src) !== "there") note(src, "there")
    }
  }

  return (
    <>
      {below ? (
        <img
          key={below === cur.last ? cur.lastKey : "u"}
          className={join("pk-pic pk-pic-under", className)}
          style={style}
          src={below}
          data-pic="there"
          data-still=""
          aria-hidden="true"
          alt=""
        />
      ) : null}
      <img
        key={state === "failed" ? `f${roundText}` : cur.key}
        {...rest}
        data-force={rest["data-force"] ?? rule?.force}
        ref={ref}
        className={join("pk-pic", className)}
        style={style}
        src={asked ? src : undefined}
        data-pic={pic}
        data-still={cur.still ? "" : undefined}
        data-over={below ? "" : undefined}
        onLoad={(e) => {
          drew()
          note(src, "there")
          onLoad?.(e)
        }}
        onError={(e) => {
          note(src, "failed")
          onError?.(e)
        }}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "opacity" && stateOf(src) === "there") {
            setShown((s) => (s.src === src && !s.faded ? { ...s, faded: true } : s))
          }
          onTransitionEnd?.(e)
        }}
      />
    </>
  )
}
