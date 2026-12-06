/* The sample book of the frame's demo: the Studio's book (kit.js BOOK, HEAD, PAGER; the mock-ups' top bar
   and tray). Sample copy; later stages put the real book on the table. */
export const SAMPLE_BOOK = {
  title: "Oahu, February 2026",
  /** The page size as the size button reads it. */
  size: "28 × 21 cm",
  pages: 26,
  folder: "2026-02 Oahu",
  /** The spread the frame opens on (Studio FOCUS 3: pages 7–8). */
  spread: "7–8",
} as const

/** A photograph of the book's folder as the tray shows it. */
export interface SamplePhoto {
  /** The Studio's number in the series `salt-water` ("08"). */
  id: string
  /** The file's name in the folder (sample copy): the tile's tooltip and the "File name" sort. */
  file: string
  /** Width over height (the Studio's tile `aspect-ratio`, to 3 places). */
  ratio: number
  /** In a frame of the book already. */
  placed: boolean
  /** Too few pixels for its frame (sample: the "3 low-res" of the mock-ups). */
  lowRes: boolean
  /** When it was taken, as an order (sample): the "Date taken" sort. */
  taken: number
  /** What it shows: the tile's name for assistive tech. */
  alt: string
  /** The 160 px rendition (`public/tiles/`, credits in `public/tiles/CREDITS.md`). */
  src: string
}

/* The Studio's tray (kit.js `PHOTOS`, the hero book `salt-water`, 38 photographs, 34 placed): number, ratio,
   placed, what it shows. Added order is the series' order. */
const SERIES: readonly (readonly [string, number, boolean, string])[] = [
  ["01", 1.333, true, "Beach with palms seen from the water, small wave breaking"],
  ["02", 1.5, true, "Lone surfer carrying a board across a wide empty beach"],
  ["03", 1.333, true, "Looking straight up through tall coconut palms"],
  ["04", 1.5, true, "Green ridge trail above the Oʻahu coast in haze"],
  ["05", 1.5, true, "Sea turtle resting on wet sand by the surf"],
  ["06", 1.5, true, "Pier seen from the water surface on a calm morning"],
  ["07", 1.5, true, "Surfer crouched inside a green barrel wave"],
  ["08", 1.5, false, "Big wave curling with spray blowing off the top"],
  ["09", 1.333, true, "Inside a breaking wave looking out at the shore"],
  ["10", 1.333, true, "Turquoise wave tube curling over the camera"],
  ["11", 0.75, true, "Swimmer underwater in clear blue sea, seen from behind"],
  ["12", 1.333, true, "Sunburst through the surface seen from underwater"],
  ["13", 1.333, true, "Sea turtle gliding under bright sun rays"],
  ["14", 1.333, true, "School of striped fish in turquoise water"],
  ["15", 1.333, true, "Turtle swimming over rippled white sand"],
  ["16", 1.333, true, "Sea turtle shell close up in shallow water"],
  ["17", 1.351, true, "Freediver hanging just below the surface"],
  ["18", 1.333, true, "Whale shark cruising through blue water"],
  ["19", 1.5, true, "Aerial view of a lone rock in bright blue sea"],
  ["20", 1.333, true, "Close view of a wave face, white foam and blue"],
  ["21", 1.5, true, "Person sitting on rocks watching the surf roll in"],
  ["22", 1.5, false, "Offshore wave seen across the dune grass"],
  ["23", 1.5, true, "Sandy cove with dunes and clear blue sky"],
  ["24", 1.5, true, "Man walking barefoot down an empty road at pink dusk"],
  ["25", 1.5, true, "Bright green fern fronds, close up"],
  ["26", 1.5, true, "White and yellow plumeria flower against dark leaves"],
  ["28", 1.5, true, "Flat teal sea with one distant swimmer"],
  ["29", 1.5, false, "Surfer lying on a board waiting on grey water"],
  ["30", 1.5, true, "Row of palms above a blurred grey sea"],
  ["31", 1.5, true, "Low sun glowing through dune grass"],
  ["32", 1.5, true, "Palm silhouettes against an orange and pink sunset"],
  ["33", 1.5, true, "Silhouette of a head against a glowing sunset sea"],
  ["34", 1.5, true, "Couple embracing in silhouette on the beach at sunset"],
  ["35", 0.667, true, "Lifeguard tower in silhouette under an orange dusk sky"],
  ["36", 1.5, true, "Long pier reflected in wet sand at pink dusk"],
  ["37", 1.5, true, "Paddleboarder and a moored sailboat under evening clouds"],
  ["38", 1.5, false, "Orange horizon over dark blue rippled water"],
  ["39", 1.5, true, "Golden backlit wave curling at sunset"],
]

/** The three low-res photographs (sample; the mock-ups say "3 low-res" and do not name them). */
const LOW_RES: ReadonlySet<string> = new Set(["10", "35", "38"])

/** The book's 38 photographs in added order. File names and times taken are sample copy, spread so that
 *  each sort gives its own order (7 and 11 are prime to 38). */
export const SAMPLE_PHOTOS: readonly SamplePhoto[] = SERIES.map(([id, ratio, placed, alt], i) => ({
  id,
  file: `IMG_${String(4801 + ((i * 7) % SERIES.length))}.jpg`,
  ratio,
  placed,
  lowRes: LOW_RES.has(id),
  taken: (i * 11) % SERIES.length,
  alt,
  src: `./tiles/salt-water-${id}.webp`,
}))

/** The folder's files that were not added (Studio `02b`; sample copy): two HEIC photos and one that could not
 *  be read. */
export const SAMPLE_LEFT_OUT: readonly { file: string; reason: "format" | "heic" | "unread" }[] = [
  { file: "IMG_4861.HEIC", reason: "heic" },
  { file: "IMG_4862.HEIC", reason: "heic" },
  { file: "IMG_4874.jpg", reason: "unread" },
]

/** The two photographs gone from the folder (Studio `31` row 6: the second and the fifth placed). */
export const SAMPLE_MISSING: readonly string[] = ["02", "05"]

export const pagesWord =(n: number) => (n === 1 ? "1 page" : `${String(n)} pages`)
export const pagerLabel = (spread: string, pages: number) => `${spread} / ${String(pages)}`
