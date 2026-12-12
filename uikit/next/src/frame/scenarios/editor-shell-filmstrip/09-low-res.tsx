import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B09 (spec 5, hand-off 4.2 in words): `1 low-res` pressed, the strip holds that photo (87). */
export const name = "Low-res"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { lowResOnly: true } }} />
}
