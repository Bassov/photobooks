/* The kit's registry of screens and features. One manifest per stage of the redesign
   (`pages/<stage>.ts`, rd-start … rd-shelf) is joined here in program order; a stage edits only its
   own file. Empty until the index item (F10) seeds it. */
export type KitFeature = { slug: string; name: string }
export type KitScreen = { id: string; title: string; features: readonly KitFeature[] }

export const SCREENS: readonly KitScreen[] = []

export const findScreen = (id: string) => SCREENS.find((s) => s.id === id)
export const findFeature = (slug: string) => SCREENS.flatMap((s) => s.features).find((f) => f.slug === slug)
