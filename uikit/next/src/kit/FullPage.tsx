import { findFeature, findScreen } from "../pages"
import { UnknownPage } from "./UnknownPage"

/** `#/full/<id>[?scenario=<name>]`: the demo alone at the window's size, no kit chrome.
 *  No demo is registered yet, so every id is the unknown-page block (spec 6.3, 6.8). */
export function FullPage({ id }: { id: string; scenario?: string }) {
  const name = findScreen(id)?.title ?? findFeature(id)?.name
  return <UnknownPage name={name ?? id} />
}
