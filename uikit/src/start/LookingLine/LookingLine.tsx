import { SmallLine } from "../SmallLine/SmallLine"

/** What Start says while a chosen folder is looked through and no photo is found yet. */
export function lookingText(folder: string): string {
  return `Looking for photos in ${folder}. You can leave it: no book is made until a photo is found.`
}

/** The small line under `Choose a photo folder…` (or the books' head) while the chosen folder is looked
 *  through: the book opens at its first photo, so the line stands only while none is found (a folder
 *  with none ends in "No photos"). Read out politely. */
export function LookingLine({ folder }: { folder: string }) {
  return (
    <div role="status" className="pk-looking">
      <SmallLine>{lookingText(folder)}</SmallLine>
    </div>
  )
}
