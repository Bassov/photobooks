/** True while `file` still reads as it did when it was found (a changed or gone file fails its read). */
export async function stillReadable(file: Blob): Promise<boolean> {
  try {
    await file.slice(0, 1).arrayBuffer()
    return true
  } catch {
    return false
  }
}

/** Each file of `files`, in its order: whether it still reads (`stillReadable`), all probed side by side. */
export function readableOf(files: readonly Blob[]): Promise<boolean[]> {
  return Promise.all(files.map(stillReadable))
}
