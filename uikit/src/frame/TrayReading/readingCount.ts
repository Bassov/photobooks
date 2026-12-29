/** The tray's reading count (`Reading photos`, `12 of 340`): while the folder is still looked through,
 *  the photos found so far are not the folder's count, so the count says `so far`. */
export function readingCount(done: number, all: number, finding: boolean): string {
  const count = `${String(done)} of ${String(all)}`
  return finding ? `${count} so far` : count
}
