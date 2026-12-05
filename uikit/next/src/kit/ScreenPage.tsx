import { findScreen } from "../pages"
import { UnknownPage } from "./UnknownPage"

/** `#/screen/<id>[?scenario=<name>]`. Placeholder head until the pages item (F10/F11). */
export function ScreenPage({ id, scenario }: { id: string; scenario?: string }) {
  const s = findScreen(id)
  if (!s) return <UnknownPage name={id} />
  return (
    <div className="pk-col is-wide" data-scenario={scenario}>
      <h1 className="pk-h1">{s.title}</h1>
    </div>
  )
}
