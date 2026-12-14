import { useEffect } from "react"
import { folderPath, type LibraryFolder } from "../../start/demo/library"
import { LibraryRows } from "../Library/LibraryRows"
import { READING_MS, type Access } from "./state"
import { LIB } from "./words"

/** Library (hand-off 4.2, `14b`, `52` fig 1; spec 4.3) on the sample folder: `LibraryRows` with the folder kept by
 *  the page. `Allow access` turns the access fine and counts the books at once. Being read, `Books` and `Preview
 *  cache` are skeleton lines until their values come (`READING_MS`). `Change folder…` asks rd-start's question
 *  (`onChange`). */
export function LibrarySection({
  folder,
  access,
  onAccess,
  onChange,
}: {
  folder: LibraryFolder
  access: Access
  onAccess: (access: Access) => void
  onChange: () => void
}) {
  useEffect(() => {
    if (access !== "reading") return
    const t = setTimeout(() => {
      onAccess("ok")
    }, READING_MS)
    return () => {
      clearTimeout(t)
    }
  }, [access, onAccess])

  const reading = access === "reading"
  return (
    <LibraryRows
      name={folder.name}
      place={folderPath(folder)}
      books={reading ? null : folder.books.length}
      access={access}
      cache={reading ? null : LIB.cache.value}
      onChange={onChange}
      onAllow={() => {
        onAccess("ok")
      }}
    />
  )
}
