// The paper's type on a coloured paper (Owner demo fix demo-dark-paper-type): the cover's tone rule (rd-cover-2,
// `cover/tone.ts`) on a spread. Ink while it holds 3 : 1 against the paper, else the light colour: the title
// and body in full, running heads, page numbers and captions a step back (72 % of the light over the paper).
// `SpreadPaper.css` reads the variables; with none set (no colour, or a light one) the kit's own colours stay.
// Self-contained: the site's door (rd-prod-w8 §3) opens this module but not `cover/`, so the few sums of
// `cover/tone.ts` it needs live here too; `paperTone.test.ts` holds them equal.

const INK = "#121311"
const ON_INK = "#f4f5f1"

const rgbOf = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const linear = (channel: number) => {
  const v = channel / 255
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

const luminance = (hex: string) => {
  const [r, g, b] = rgbOf(hex)
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** Ink on `ground` falls under 3 : 1 (WCAG contrast; ink is the darker of the two). */
const lightOn = (ground: string) => (luminance(ground) + 0.05) / (luminance(INK) + 0.05) < 3

/** `a` at weight `t` over `b`, each channel rounded to 8 bits. */
function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgbOf(a)
  const [br, bg, bb] = rgbOf(b)
  const mix = (p: number, q: number) => Math.round(p * t + q * (1 - t)).toString(16).padStart(2, "0")
  return "#" + mix(ar, br) + mix(ag, bg) + mix(ab, bb)
}

export type PaperTypeVars = {
  "--pk-paper-type"?: string
  "--pk-paper-mark"?: string
}

/** CSS variables for the type on a paper of colour `ground` (`#rrggbb`); none for no colour or a light paper. */
export function paperTypeVars(ground: string | undefined): PaperTypeVars {
  if (ground === undefined || !lightOn(ground)) return {}
  return { "--pk-paper-type": ON_INK, "--pk-paper-mark": mixHex(ON_INK, ground, 0.72) }
}
