import { useState, type ReactNode } from "react"
import { BOOK } from "../../book/demo/book"
import { FlatplanCell } from "../../book/FlatplanCell/FlatplanCell"
import { SpreadPaper } from "../../book/SpreadPaper/SpreadPaper"
import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { COVER } from "../../cover/demo/cover"
import { photoOf, sampleOf } from "../../sample/photos"
import { GROUND } from "../../sample/book"
import { BookTile } from "../../start/BookTile/BookTile"
import { bookLine } from "../../start/BookTile/line"
import { sampleFace } from "../../start/demo/face"
import { BOOKS, SAMPLE_NOW } from "../../start/demo/library"
import { PhotoTile, PhotoTiles } from "../../ui/PhotoTile/PhotoTile"
import { PictureHold } from "../../ui/Picture/Picture"
import { PHOTO_TROUBLE } from "../../ui/Picture/usePhotoTrouble"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { tileOf } from "../sample"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

/** No side row: it follows Photo tiles in Feedback (Designer Spec rd-demo-book-1 7, last row). */
export const card: CardMeta = {
  id: "picture-wait",
  title: "A picture on its way",
  group: "Feedback",
  span: 12,
  note: "Until a photograph arrives its place shows the picture's own colour",
}

/* The specimens of the Studio's board `78` (studio/photobooks/editor/full/78-photo-states.html), each the real place.
   A waiting picture is a held one (`PictureHold late`: never asked), so the board looks the same on every load and
   with no network; `arriving` is `force="mid"`, half faded in. The places share the arrival store with the rest of
   the page, so no picture waits here at a width another specimen has there (it would lie under the waiting one). */

/** The book's ids of a spread's pictures. */
const idsOf = (index: number): string[] =>
  (BOOK.spreads[index]?.photos ?? []).flatMap((p) => {
    const at = p ? sampleOf(p.src) : null
    return at ? [at.id] : []
  })

/** Pages 7–8: picture 05 waits in its tone (the board's spread on the table, Spec check 1). */
const SEVEN = 3
/** Pages 11–12 (pictures 09 and 10): arriving and there (the board's first row); no tile of the page shows them. */
const NINE = 5
/** The first spread on the kit's Black paper. */
const BLACK = BOOK.spreads.findIndex((s) => s.ground === GROUND.dark && s.photos.length > 0)
/** The sample book's cover photograph. */
const COVER_ID = sampleOf(COVER.photo.src)?.id ?? "91"
const SAMPLE = BOOKS[0]

/** A cell of the whole book by itself, at the width it has at 1440 × 900. */
function BookCell({ index }: { index: number }) {
  const spread = BOOK.spreads[index]
  return (
    <div role="list" style={{ width: 266 }}>
      <FlatplanCell kind="spread" label={spread?.pages ?? ""}>
        <SpreadPaper book={BOOK} index={index} dropSize="cell" />
      </FlatplanCell>
    </div>
  )
}

/** One tray tile at the tray's height, its tone under its picture. */
function Tile({ id, placed, tone = true }: { id: string; placed?: boolean; tone?: boolean }) {
  return (
    <PhotoTiles aria-label={`Photo ${id}`} selectionMode="none">
      <PhotoTile id={id} {...tileOf(id)} tone={tone ? photoOf(id).tone : undefined} placed={placed} />
    </PhotoTiles>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div style={{ marginTop: 20 }}>{children}</div>
}

/** The trouble toast of the editor and Books (Spec 4) as it stands; its action asks nothing again here. */
function trouble(): ToastQueue {
  const q = new ToastQueue({ timeout: Infinity })
  q.add({ ...PHOTO_TROUBLE, action: { label: PHOTO_TROUBLE.action?.label ?? "Try again" } })
  return q
}

export default function PictureWait() {
  const [toast] = useState(trouble)
  return (
    <>
      <Line>
        <Cell label="Waiting">
          <PictureHold late={idsOf(SEVEN)}>
            <BookCell index={SEVEN} />
          </PictureHold>
        </Cell>
        <Cell label="Arriving">
          <PictureHold force="mid">
            <BookCell index={NINE} />
          </PictureHold>
        </Cell>
        <Cell label="There">
          <BookCell index={NINE} />
        </Cell>
        <Cell label="Black paper">
          <PictureHold late={idsOf(BLACK)}>
            <BookCell index={BLACK} />
          </PictureHold>
        </Cell>
        <Cell label="The Cover cell">
          <PictureHold late={[COVER_ID]}>
            <div role="list" style={{ width: 266 }}>
              <FlatplanCell kind="cover" label="Cover">
                <CoverFace cover={COVER} face="front" />
              </FlatplanCell>
            </div>
          </PictureHold>
        </Cell>
      </Line>
      <Row>
        <Line>
          <Cell label="Tile waiting">
            <PictureHold late={["90"]}>
              <Tile id="90" />
            </PictureHold>
          </Cell>
          <Cell label="Tile arriving">
            <PictureHold force="mid">
              <Tile id="89" />
            </PictureHold>
          </Cell>
          <Cell label="Tile there">
            <Tile id="88" />
          </Cell>
          <Cell label="Placed, waiting">
            <PictureHold late={["03"]}>
              <Tile id="03" placed />
            </PictureHold>
          </Cell>
          <Cell label="Placed, there">
            <Tile id="04" placed />
          </Cell>
          {SAMPLE ? (
            <Cell label="The Books tile">
              <PictureHold late={[COVER_ID]}>
                <div role="list">
                  <BookTile
                    book={SAMPLE}
                    face={sampleFace(SAMPLE)}
                    line={bookLine(SAMPLE.pages, SAMPLE.edited, SAMPLE_NOW)}
                    onOpen={() => undefined}
                  />
                </div>
              </PictureHold>
            </Cell>
          ) : null}
          <Cell label="No colour known">
            <PictureHold late={["15"]}>
              <Tile id="15" tone={false} />
            </PictureHold>
          </Cell>
        </Line>
      </Row>
      <Row>
        <Line>
          <Cell label="A spread on the table">
            <PictureHold late={["05"]}>
              <div style={{ width: 520 }}>
                <SpreadPaper book={BOOK} index={SEVEN} />
              </div>
            </PictureHold>
          </Cell>
          <Cell label="The cover’s front">
            <PictureHold late={[COVER_ID]}>
              <div style={{ width: 260, aspectRatio: "280 / 210", position: "relative", overflow: "hidden" }}>
                <CoverFace cover={COVER} face="front" />
              </div>
            </PictureHold>
          </Cell>
          <Cell label="Photos did not load">
            <ToastRegion queue={toast} isStatic />
          </Cell>
        </Line>
      </Row>
    </>
  )
}
