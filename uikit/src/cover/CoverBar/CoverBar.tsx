import { useContext, useState } from "react"
import { COLOURS, type Cover, type CoverDesign, DESIGNS, FONTS, fontOf } from "../demo/cover"
import { type AddedFont, BookFontsContext, type FontAnswer, type FontFoot, useFontReader } from "../demo/fonts"
import { fontWords } from "../demo/fontWords"
import { toneOf } from "../photoTone"
import { CoverBarView } from "./CoverBarView"

export interface CoverBarProps {
  cover: Cover
  onDesign: (design: CoverDesign) => void
  onColour: (colour: string) => void
  onFont: (font: string) => void
  /** The spine's note: the font list keeps 12 px clear of it. */
  note: HTMLElement | null
  /** The font list open at the start (scenario CV02). */
  defaultFontsOpen?: boolean
  /** The pager's forward arrow: the front endpaper (spec 4.5). The back arrow is off: the Cover comes first. */
  onNext?: () => void
  /** Where a font read from a file lands (C17); without it the list's last row reads nothing. */
  onAddFont?: FontAnswer
  /** A scenario's read that does not end (CV22, CV23). */
  adding?: string
  /** What the list says at its foot (CV26). */
  foot?: FontFoot
  /** A refused file's words standing in the open list at the start (C18: CV27–CV29). */
  refused?: FontFoot
  /** Where a file refused after the list closed is said: a plain toast with the triangle (C18: CV30). */
  onToast?: (text: string) => void
}

const NO_ANSWER: FontAnswer = () => undefined
const NO_FONTS: readonly AddedFont[] = []
const NO_TOAST = () => undefined

/** The kit's bar (`CoverBarView`) on the sample's data: its designs, colours and faces, the title's font by the
 *  sample's rule, the book's added fonts from `BookFontsContext`, and the sample's reader of font files (held here,
 *  so a read goes on while the list is closed, rd-cover-1 4.9.4). */
export function CoverBar({
  cover,
  onAddFont = NO_ANSWER,
  adding,
  refused,
  onToast = NO_TOAST,
  ...props
}: CoverBarProps) {
  const [open, setOpen] = useState(props.defaultFontsOpen ?? false)
  const added = useContext(BookFontsContext)
  const font = fontOf(cover)
  const reader = useFontReader(font, cover.fonts ?? NO_FONTS, onAddFont, adding, { open, onToast, refused })
  return (
    <CoverBarView
      {...props}
      cover={cover}
      designs={DESIGNS}
      colours={COLOURS}
      faces={FONTS}
      font={font}
      tone={toneOf(cover.photo.src)}
      added={added}
      words={fontWords}
      reader={reader}
      onFontsOpenChange={setOpen}
    />
  )
}
