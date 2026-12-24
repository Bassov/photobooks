import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { bookPageNumberPosition } from '../../../../core/pageNumbers'
import { pageNumberPosition } from '../../../../core'
import {
  dispatchBookOp,
  getLayoutBookSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { Link, NumberField, Section, Switch, TextField } from '../../../kit'
import {
  gridValue,
  Inspector,
  InspectorHeader,
  type GridKey,
} from '../../../kitDesign'
import { usedOn } from '../../../kitMasters'
import { sameOp, sameShown } from '../../design/grid/gridValues'
import { masterName, usedPages } from '../mastersModel'
import { takeBackTyping, useTypingDraft } from '../../../../editor/typingDraft'
import { renameMaster } from '../rowActions'

/** One typing of a master's name, one step: a fresh key per typing. */
const nextNameKey = () => `master-name:${crypto.randomUUID()}`
import { holdSameOff, isSameOff, unpick } from '../state/edit'
import { gridOp, masterGrid } from './gridValues'
import { typeGridNumber } from './typeGridNumber'
import './panel.css'

interface GridField {
  key: GridKey
  label: string
  /** Counts are whole; millimetres show one decimal and the unit. */
  mm: boolean
}

/** The kit's Grid blocks (kit `MasterInspector`'s `BLOCKS`): the grid's numbers, then the margins. */
const NUMBERS: readonly GridField[] = [
  { key: 'cols', label: 'Columns', mm: false },
  { key: 'rows', label: 'Rows', mm: false },
  { key: 'gutter', label: 'Gutter', mm: true },
  { key: 'rowGap', label: 'Row gap', mm: true },
]
const MARGINS: readonly GridField[] = [
  { key: 'top', label: 'Top', mm: true },
  { key: 'bottom', label: 'Bottom', mm: true },
  { key: 'inside', label: 'Inside', mm: true },
  { key: 'outside', label: 'Outside', mm: true },
]
const MM = { maximumFractionDigits: 1 } as const
const COUNT = { maximumFractionDigits: 0 } as const

/** One grid number. Its props are plain values, so a commit re-renders only the field whose number changed (the
 *  kit's NumberField is heavy, and Enter renders in a sync flush: eight of them on every edit were most of the
 *  edit's frame); the write reads the master's panel from the store when the number is typed. */
const GridNumber = memo(function GridNumber({
  parentId,
  field,
  value,
  off,
}: {
  parentId: string
  field: GridField
  value: number
  off: boolean
}) {
  const { key, label, mm } = field
  return (
    <div>
      <NumberField
        label={label}
        {...(mm && { unit: 'mm' })}
        value={value}
        formatOptions={mm ? MM : COUNT}
        onChange={(v) => {
          typeGridNumber(parentId, key, v, off)
        }}
      />
    </div>
  )
})

/** The master's name in place (the kit's `NameField`): Enter or leaving keeps it, trimmed; Esc or an empty field
 *  leaves the old one. `picked`: a master just made opens with its name picked, to be typed over. */
function NameField({
  name,
  picked,
  onRename,
}: {
  name: string
  picked: boolean
  onRename: (name: string, key: string) => void
}) {
  const [draft, setDraft] = useState(name)
  const [was, setWas] = useState(name)
  // the typing's history key (its writes while typing and the kept name: one step); `null` while not typing
  const [key, setKey] = useState<string | null>(null)
  const typed = useTypingDraft()
  const wrap = useRef<HTMLDivElement>(null)
  const dropped = useRef(false)
  if (was !== name) {
    setWas(name)
    // a name kept while typing is the field's own: the letters (a trailing space) stay
    if (key === null) setDraft(name)
  }
  useEffect(() => {
    if (!picked) return
    const input = wrap.current?.querySelector('input')
    input?.focus()
    input?.select()
  }, [picked])
  const keep = () => {
    // Esc's own leaving: the old name is back already
    if (dropped.current) return
    typed.drop()
    setKey(null)
    const t = draft.trim()
    if (t !== '' && t !== name) onRename(t, key ?? nextNameKey())
    else setDraft(name)
  }
  const type = (text: string) => {
    setDraft(text)
    const k = key ?? nextNameKey()
    setKey(k)
    const t = text.trim()
    // an empty field keeps the old name
    if (t === '') typed.drop()
    else
      typed.type(() => {
        onRename(t, k)
      })
  }
  return (
    <div
      ref={wrap}
      className="pk-mi-name"
      onKeyDown={(e) => {
        if (e.key === 'Enter') keep()
        else if (e.key === 'Escape' && e.target instanceof HTMLElement) {
          e.preventDefault()
          if (key !== null) takeBackTyping(typed, key)
          setKey(null)
          setDraft(name)
          dropped.current = true
          e.target.blur()
          dropped.current = false
        }
      }}
    >
      <TextField
        aria-label="Name"
        value={draft}
        onChange={type}
        onBlur={keep}
      />
    </div>
  )
}

/**
 * The master's panel with nothing selected (Spec rd-prod-w4 §7 P32a): the kit's `MasterInspector` composed here from
 * the same parts (the kit part is held back from the door: app strict tsc). Header `Master A` / `Untitled, used on
 * 3 spreads`; Name through `renameMaster` (trimmed, empty keeps); Grid through P24a's grid ops on the master's id (one
 * step each; a number out of range stores nothing); `Same on all sides` read from the four margins, held off for the
 * session; Page numbers `setParentPageNumbers` at the book's place. `Change in Book settings` is drawn off: the
 * product's size button opens its Book settings without the kit's popover context.
 */
export function MasterPanel({
  parentId,
  picked,
}: {
  parentId: string
  picked: boolean
}) {
  const book = useSyncExternalStore(subscribeBookStore, getLayoutBookSnapshot)
  const [off, setOff] = useState(() => isSameOff(parentId))
  const grid = masterGrid(book, parentId)
  if (grid === null) return null
  const { panel, parent } = grid
  const letter = panel.master ?? ''
  const name = masterName(parent)
  const same = sameShown(panel, off)
  const numbers = pageNumberPosition(parent) !== null
  const run = (op: ReturnType<typeof gridOp>) => {
    if (op !== null) dispatchBookOp(op)
  }
  const block = (fields: readonly GridField[]) => (
    <div className="pk-insp-g2 pk-insp-grid">
      {fields.map((field) => (
        <GridNumber
          key={field.key}
          parentId={parentId}
          field={field}
          value={gridValue(grid.grid, field.key)}
          off={off}
        />
      ))}
    </div>
  )
  return (
    <Inspector
      header={
        <InspectorHeader
          icon="spread"
          title={`Master ${letter}`}
          sub={`${name}, ${usedOn(usedPages(book, parentId).length)}`}
        />
      }
    >
      <Section title="Name">
        <NameField
          key={letter}
          name={name}
          picked={picked}
          onRename={(next, key) => {
            renameMaster(letter, next, key)
            unpick()
          }}
        />
      </Section>
      <Section title="Grid">
        {block(NUMBERS)}
        <div className="pk-insp-subhead">Margins</div>
        {block(MARGINS)}
        <Switch
          className="pk-insp-switch"
          isSelected={same}
          onChange={(on) => {
            holdSameOff(parentId, !on)
            setOff(!on)
            run(sameOp(panel, on))
          }}
        >
          Same on all sides
        </Switch>
      </Section>
      <Section title="Page numbers">
        <Switch
          className="pk-insp-switch"
          isSelected={numbers}
          onChange={(on) => {
            dispatchBookOp({
              type: 'setParentPageNumbers',
              parentId,
              position: on ? bookPageNumberPosition(book) : null,
            })
          }}
        >
          Show on this master
        </Switch>
        {numbers ? (
          <>
            <p className="pk-mi-note">In the outer corners, as 1, 2, 3</p>
            <div className="pk-insp-links">
              <Link isDisabled>Change in Book settings</Link>
            </div>
          </>
        ) : (
          <p className="pk-mi-note">Its spreads print no page numbers</p>
        )}
      </Section>
    </Inspector>
  )
}
