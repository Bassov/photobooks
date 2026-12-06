import { Site } from "../../Site/Site"

/* SH21 (spec rd-shelf 5, `review/shelf/21`): the photo credits sheet open over the shelf of eight. */
export const name = "Photo credits"
export function Demo() {
  return <Site books="eight" start={{ credits: true }} />
}
