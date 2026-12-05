/* The kit's registry of screens and features (spec 6.2). One manifest per stage of the redesign
   (`pages/<stage>.ts`, rd-start … rd-shelf) is joined here in program order; a stage edits only its
   own file. */
import { screens as kitSample } from "./kit-sample"
import { screens as book } from "./rd-book"
import { screens as cover } from "./rd-cover"
import { screens as design } from "./rd-design"
import { screens as finish } from "./rd-finish"
import { screens as frame } from "./rd-frame"
import { screens as masters } from "./rd-masters"
import { screens as settings } from "./rd-settings"
import { screens as shelf } from "./rd-shelf"
import { screens as start } from "./rd-start"
import type { KitScreen } from "./types"

export type { KitFeature, KitScreen, StageId } from "./types"

/** Every screen, hidden ones too (reachable by address). */
export const SCREENS: readonly KitScreen[] = [
  ...start,
  ...frame,
  ...book,
  ...design,
  ...masters,
  ...cover,
  ...finish,
  ...settings,
  ...shelf,
  ...kitSample,
]

/** The screens the index lists and counts, in program order. */
export const LISTED: readonly KitScreen[] = SCREENS.filter((s) => !s.hidden)

export const findScreen = (id: string) => SCREENS.find((s) => s.id === id)
export const findFeature = (slug: string) => SCREENS.flatMap((s) => s.features).find((f) => f.slug === slug)
