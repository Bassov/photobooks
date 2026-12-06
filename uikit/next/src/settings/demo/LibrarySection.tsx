import { useEffect, useState } from "react"
import { Button } from "../../ui/Button/Button"
import { CutText } from "../CutText/CutText"
import { ReadPending, ReadRow, ReadRows, ReadValue } from "../ReadRows/ReadRows"
import { READING_MS, type Access } from "./state"
import { LIB } from "./words"
import "./LibrarySection.css"

/** The folder's access row (hand-off 4.2, `52` fig 1; spec 4.3): the tick and `Allowed…`; Chrome withholding the
 *  folder, the triangle and `Allow access` under it; the folder not found, the triangle and the line. */
function AccessRow({ access, onAllow }: { access: Access; onAllow: () => void }) {
  const { label, fine, value, look, ask, allow, lost, lostHint } = LIB.access
  if (access === "ask")
    return (
      <ReadRow
        label={label}
        command={
          <Button size={28} onPress={onAllow}>
            {allow}
          </Button>
        }
      >
        <ReadValue icon="tri" said={look}>
          {ask}
        </ReadValue>
      </ReadRow>
    )
  if (access === "lost")
    return (
      <ReadRow label={label} under={lostHint}>
        <ReadValue icon="tri" said={look}>
          {lost}
        </ReadValue>
      </ReadRow>
    )
  return (
    <ReadRow label={label}>
      <ReadValue icon="tick" said={fine}>
        {value}
      </ReadValue>
    </ReadRow>
  )
}

/** Library (hand-off 4.2, `14b`, `52` fig 1; spec 4.3): the folder as one row of 14's list (54 tall between
 *  hairlines) with `Change folder…` at the right, then three read rows. `Allow access` turns the access fine and
 *  counts the books at once. Being read, `Books` and `Preview cache` are skeleton lines until their values come
 *  (`READING_MS`), fading in. Change folder's question is T3. */
export function LibrarySection({ access, onAccess }: { access: Access; onAccess: (access: Access) => void }) {
  const [arrived, setArrived] = useState(false)
  useEffect(() => {
    if (access !== "reading") return
    const t = setTimeout(() => {
      setArrived(true)
      onAccess("ok")
    }, READING_MS)
    return () => {
      clearTimeout(t)
    }
  }, [access, onAccess])

  const reading = access === "reading"
  const counted = access === "ok" || reading
  return (
    <>
      <div className="pk-set-folder">
        <div className="pk-set-folder-row">
          <div className="pk-set-folder-name">
            <CutText className="pk-set-folder-word" text={LIB.name} />
            <CutText className="pk-set-folder-place" text={LIB.place} />
          </div>
          <Button size={28}>{LIB.change}</Button>
        </div>
      </div>
      <ReadRows>
        <ReadRow label={LIB.books.label}>
          {reading ? (
            <ReadPending width={28} said={LIB.reading} />
          ) : (
            <ReadValue quiet={!counted} arrived={arrived}>
              {counted ? LIB.books.value : LIB.books.none}
            </ReadValue>
          )}
        </ReadRow>
        <AccessRow
          access={access}
          onAllow={() => {
            onAccess("ok")
          }}
        />
        <ReadRow label={LIB.cache.label} under={LIB.cache.hint}>
          {reading ? (
            <ReadPending width={52} said={LIB.reading} />
          ) : (
            <ReadValue arrived={arrived}>{LIB.cache.value}</ReadValue>
          )}
        </ReadRow>
      </ReadRows>
    </>
  )
}
