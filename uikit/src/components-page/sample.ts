import { photoOf, photoSrc } from "../sample/photos"

/** A picture of the sample book as a tile of the components page (Designer Spec rd-demo-book 2: the page takes its
 *  photographs from the sample, nobody in them: 01, 02, 03, 04, 07, 08, 11, 12, 15, 16), at the tray's 160. */
export function tileOf(id: string): { src: string; ratio: number; alt: string } {
  const p = photoOf(id)
  return { src: photoSrc(id, 160), ratio: Math.round((p.w / p.h) * 1000) / 1000, alt: p.alt }
}
