import { Site } from "../../Site/Site"

/* SH15 (spec rd-shelf 5, `review/shelf/20b`): the keyboard moving between the books; the ring on the third spine
   (Dublin, on foot; Ruby in hand). */
export const name = "Keyboard"
export function Demo() {
  return <Site books="eight" start={{ focus: 3 }} />
}
