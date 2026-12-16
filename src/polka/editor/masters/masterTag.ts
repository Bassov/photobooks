import { createElement, type ReactNode } from 'react'
import { TagHost } from './TagHost'

/** `Plan`'s `tag` (Spec rd-prod-w4 §6 P31b): a spread's master tag, by its index and pages. The kit calls it only in
 *  Design. */
export function masterTag(index: number, pages: string): ReactNode {
  return createElement(TagHost, { index, pages })
}
