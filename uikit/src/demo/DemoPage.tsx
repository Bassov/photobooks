import { useEffect, useRef, useState } from "react"
import { UNSAFE_PortalProvider } from "react-aria"
import { enter } from "./address"
import { placeOf } from "./places"
import { Product } from "./Product"
import { useSession } from "./session"
import { useStripForm } from "./Strip/form"
import { DemoStrip } from "./Strip/DemoStrip"
import "./DemoPage.css"

/** `#/demo`: the strip over the product's window (Designer spec rd-demo 3, 4.2). The address's jump is taken before
 *  the first paint on entry (no cross-fade from the first run), and again when the address names a place later.
 *  The checks read `data-place`, `data-screen`, `data-form` here (spec 4.2). */
export function DemoPage({ scenario }: { scenario?: string }) {
  useState(() => {
    enter()
    return null
  })
  useEffect(() => {
    if (scenario !== undefined) enter()
  }, [scenario])
  const s = useSession()
  const place = placeOf(s)
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const form = useStripForm(root)
  // the product's overlays open inside its window, never over the strip (spec 4.3)
  const win = useRef<HTMLDivElement>(null)
  return (
    <div ref={setRoot} className="pk-demo" data-place={place} data-screen={s.screen} data-form={form}>
      <DemoStrip place={place} line={s.line} form={form} />
      <div ref={win} className="pk-demo-win" data-pk-win="">
        <UNSAFE_PortalProvider getContainer={() => win.current}>
          <Product />
        </UNSAFE_PortalProvider>
      </div>
    </div>
  )
}
