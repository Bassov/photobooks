import type { SitePageInput } from '../../site/siteInput'
import type { ShelfData } from '../model/bookOf'

/** What every slot of `mountSite` is given (rd-prod-w8 §4): the page, the site's root, its data and the shelf made of it. */
export interface SlotContext {
  doc: Document
  host: HTMLElement
  input: SitePageInput
  data: ShelfData
}

/** A slot's fixed signature: `mountSite` calls it once with the context; a later item replaces the slot's file. */
export type Slot<Part> = (ctx: SlotContext) => Part
