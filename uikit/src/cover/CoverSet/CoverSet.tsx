import type { Ref } from "react"
import type { CoverTextSlot } from "../CoverFace/CoverFaceView"
import { type Cover, FONTS } from "../demo/cover"
import type { Shop } from "../demo/shops"
import { spineMm, spineNote } from "../demo/spine"
import { toneOf } from "../photoTone"
import type { SpinePlace } from "../SpineField/Spine"
import { CoverSetView } from "./CoverSetView"

/** The sample's hinge past its safe margin: Generic's 5 mm safe, 8 mm hinge (the product's generic profile). */
const HINGE_PAST_SAFE = 3

export interface CoverSetProps {
  cover: Cover
  /** The book's page count: the spine's width by the shop's rule. */
  pages: number
  shop: Shop
  page?: { w: number; h: number }
  /** The spine's note, for the Title font list that keeps clear of it (C3). */
  noteRef?: Ref<HTMLSpanElement>
  /** The title and the back's text as text places (C5). */
  text?: CoverTextSlot
  /** The spine as a text place, typed in its field (C6). */
  spine?: SpinePlace
}

/** The kit's set (`CoverSetView`) on the sample's data: the spine and its note by the shop's rule, the sample's
 *  title faces, its picture's tone, the shop's safe margin with the hinge 3 mm past it. */
export function CoverSet({ cover, pages, shop, page, noteRef, text, spine }: CoverSetProps) {
  return (
    <CoverSetView
      cover={cover}
      spineMm={spineMm(shop, pages)}
      note={spineNote(shop, pages)}
      faces={FONTS}
      tone={toneOf(cover.photo.src)}
      safe={{ side: shop.safe, hinge: shop.safe + HINGE_PAST_SAFE }}
      {...(page ? { page } : {})}
      noteRef={noteRef}
      text={text}
      spine={spine}
    />
  )
}
