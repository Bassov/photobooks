import { useState } from "react"
import { placeOf } from "./places"
import { useSession } from "./session"
import { useStripForm } from "./Strip/form"
import { DemoStrip } from "./Strip/DemoStrip"
import "./DemoPage.css"

/** `#/demo`: the strip over the product's window (Designer spec rd-demo 3). The window is empty until the product
 *  stands in it (X3). The checks read `data-place`, `data-screen`, `data-form` here (spec 4.2). */
export function DemoPage() {
  const s = useSession()
  const place = placeOf(s)
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const form = useStripForm(root)
  return (
    <div ref={setRoot} className="pk-demo" data-place={place} data-screen={s.screen} data-form={form}>
      <DemoStrip place={place} line={s.line} form={form} />
      <div className="pk-demo-win" data-pk-win="" />
    </div>
  )
}
