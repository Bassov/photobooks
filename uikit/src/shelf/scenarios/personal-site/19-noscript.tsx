import { Site } from "../../Site/Site"

/* SH19 (spec rd-shelf 5; rd-prod-w8-1 §2, mock-up 85): a browser with scripts turned off. The page it reads, as the
   product writes it in <noscript> (`page.ts` `noScriptMarkup`): the owner's header, the line that says why the
   books do not stand, the eight titles as a list with their years, the footer; the scene is not started. */
export const name = "No script"
export function Demo() {
  return <Site books="eight" hold="noscript" />
}
