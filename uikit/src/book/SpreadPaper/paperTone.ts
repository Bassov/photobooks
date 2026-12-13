// The paper's type on a coloured paper (Owner demo fix demo-dark-paper-type): the cover's tone rule (rd-cover-2,
// `cover/demo/tone.ts`) on a spread. Ink while it holds 3 : 1 against the paper, else the light colour: the title
// and body in full, running heads, page numbers and captions a step back (72 % of the light over the paper).
// `SpreadPaper.css` reads the variables; with none set (no colour, or a light one) the kit's own colours stay.

import { lightOn, mixHex, ON_INK } from "../../cover/demo/tone"

export type PaperTypeVars = {
  "--pk-paper-type"?: string
  "--pk-paper-mark"?: string
}

/** CSS variables for the type on a paper of colour `ground` (`#rrggbb`); none for no colour or a light paper. */
export function paperTypeVars(ground: string | undefined): PaperTypeVars {
  if (ground === undefined || !lightOn(ground)) return {}
  return { "--pk-paper-type": ON_INK, "--pk-paper-mark": mixHex(ON_INK, ground, 0.72) }
}
