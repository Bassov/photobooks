import type { ComponentType } from 'react'
import { SECTIONS, type Section } from '../kitSettings'
import { Hosting } from './sections/Hosting'
import { Library } from './sections/Library'
import { Shops } from './sections/Shops'
import { Site } from './sections/Site'

/** A section's column; `null` while its item has not merged. */
export type SectionSlot = ComponentType | null

/** The four slots, one file each, so each section's item edits only its own. */
export const SLOTS: Readonly<Record<Section, SectionSlot>> = {
  Library,
  Hosting,
  'Print shops': Shops,
  Site,
}

/** The sections built, in the kit's order: a `null` slot is not listed. */
export function listedSections(
  slots: Readonly<Record<Section, SectionSlot>> = SLOTS,
): readonly Section[] {
  return SECTIONS.filter((section) => slots[section] !== null)
}

/** The section to show: the one asked for when it is listed, else the first listed. */
export function shownSection(
  asked: Section,
  listed: readonly Section[],
): Section {
  return listed.includes(asked) ? asked : (listed[0] ?? asked)
}
