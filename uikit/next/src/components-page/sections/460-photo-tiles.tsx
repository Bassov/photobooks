import type { ReactNode } from "react"
import { PhotoTile, PhotoTiles } from "../../ui/PhotoTile/PhotoTile"
import type { CardMeta } from "../sections"
import { Cell } from "../specimens"

export const card: CardMeta = {
  id: "photo-tiles",
  title: "Photo tiles",
  group: "Feedback",
  row: "Photo tiles",
  span: 6,
  note: "A fixed height, the photo's own proportions. Selection is 2 px of ink",
}

/** One state: a row of one tile, so each specimen is a real grid list of its own. */
function State({ label, selected, children }: { label: string; selected?: string; children: ReactNode }) {
  return (
    <Cell label={label}>
      <PhotoTiles aria-label={label} height={52} defaultSelectedKeys={selected === undefined ? undefined : [selected]}>
        {children}
      </PhotoTiles>
    </Cell>
  )
}

/* Studio screens/21-kit-feedback.js "Photo tiles" (kit.css .k-thumbs.is-states: 52 px tall, 6 px of
   room above for the hover lift; 12 px apart, as the Studio's shot measures). */
export default function PhotoTilesCard() {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", flexWrap: "wrap", gap: 12, paddingTop: 6 }}>
      <State label="Default">
        <PhotoTile id="d" src="./tiles/salt-water-04.webp" ratio={1.5} alt="Green ridge trail above the coast" />
      </State>
      <State label="Hover">
        <PhotoTile id="h" src="./tiles/salt-water-06.webp" ratio={1.5} alt="Pier seen from the water" data-force="hover" />
      </State>
      <State label="Selected" selected="s">
        <PhotoTile id="s" src="./tiles/salt-water-12.webp" ratio={1.333} alt="Sunburst seen from underwater" />
      </State>
      <State label="Focus">
        <PhotoTile id="f" src="./tiles/salt-water-07.webp" ratio={1.5} alt="Surfer inside a green barrel" data-force="focus" />
      </State>
      <State label="Placed">
        <PhotoTile id="p" src="./tiles/salt-water-09.webp" ratio={1.333} alt="Inside a breaking wave" placed />
      </State>
      <State label="Arriving">
        <PhotoTile id="a" status="arriving" ratio={0.75} alt="Photo 11, being read" />
      </State>
      <State label="Missing">
        <PhotoTile id="m" status="missing" ratio={1.333} alt="Photo 13, file not found" />
      </State>
    </div>
  )
}
