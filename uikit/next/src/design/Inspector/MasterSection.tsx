import { useEffect, useId, useRef, useState } from "react"
import { Button as AriaButton } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { Section } from "../../ui/Section/Section"
import { Select } from "../../ui/Select/Select"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { type MasterChange, type MasterChoice, masterWord } from "../demo/spreadPanel"

/* The Master section of a spread (Designer spec rd-design 3 row MasterSection; hand-off 4.7 "Spread, at rest",
   "A spread with no master"; Studio `_insp.js` `spread`, `_design.js` `spreadSecs`, kit.css `.k-sub`, `.k-change`,
   `.k-reset`; `06`, `06c`, `38`). The select 170 × 28 and `Edit master` 90 × 28; `Changed on this spread` and its
   rows (24 tall, each with its 22 × 22 reset) and `Reset to master` only when something is changed: 199 tall with
   two changes, 77 at rest. With no master the select reads `None` and `Edit master` is off. The rows come in as a
   prop (rd-masters M14 feeds them from its own changes).
   The list (rd-masters M14; Spec 3 `MasterSection` list, 4.5; hand-off rd-masters 4.5 "The list", `49`): a `ul`
   labelled by its heading, rows 8 apart; a row under the pointer has the `--fill` ground 8 px past both ends
   (radius 2), and a row under the pointer or with focus inside tells its host (`onShow`: its item's 1 px line on
   the page). A row's button is named `Reset Running head, left to master`; under the pointer `--tint` and ink,
   its plain tooltip `Reset to master` 112 × 28, 8 px above, its right edge 6 px past the button's. A row reset
   leaves; focus goes to the next row's button, else to `Edit master`. */

const NONE = "none"

/** The tooltip's right edge past its button's (Spec 3: 6 px). */
const TIP_PAST = 6

export interface MasterSectionProps {
  masters: readonly MasterChoice[]
  /** The spread's master, `null` for `None`. */
  master: string | null
  onMaster: (master: string | null) => void
  /** What this spread changed of its master. */
  changes: readonly MasterChange[]
  onReset: (id: string) => void
  onResetAll: () => void
  /** `Edit master` (rd-masters opens the master). */
  onEdit?: () => void
  /** The row drawn under the pointer as a scenario opens (a still: it goes when the pointer leaves a row). */
  under?: string
  /** The row under the pointer, else the row with focus inside, else `null`: its item shows its line. */
  onShow?: (id: string | null) => void
}

export function MasterSection({
  masters,
  master,
  onMaster,
  changes,
  onReset,
  onResetAll,
  onEdit,
  under,
  onShow,
}: MasterSectionProps) {
  const shown = master === null ? [] : changes
  const headId = useId()
  const [hover, setHover] = useState<string | null>(under ?? null)
  const [focus, setFocus] = useState<string | null>(null)
  // after a row's reset: the next row's button, else `Edit master` (null: Edit master)
  const [next, setNext] = useState<{ id: string | null } | null>(null)
  const root = useRef<HTMLDivElement>(null)

  const live = shown.some((c) => c.id === hover) ? hover : null
  const focused = shown.some((c) => c.id === focus) ? focus : null
  const showing = live ?? focused
  useEffect(() => {
    onShow?.(showing)
  }, [showing, onShow])

  // the scenario's still goes at the first pointer move that is not over its row
  useEffect(() => {
    if (under === undefined) return
    const move = (e: PointerEvent) => {
      window.removeEventListener("pointermove", move)
      const over = e.target instanceof Element ? e.target.closest(".pk-insp-change") : null
      if (over?.querySelector(`[data-id="${under}"]`) == null) setHover((h) => (h === under ? null : h))
    }
    window.addEventListener("pointermove", move)
    return () => window.removeEventListener("pointermove", move)
  }, [under])

  useEffect(() => {
    if (!next) return
    setNext(null)
    const at = root.current
    const reset = next.id === null ? null : at?.querySelector<HTMLElement>(`.pk-insp-reset[data-id="${next.id}"]`)
    const edit = at?.querySelector<HTMLElement>(":scope > .pk-insp-master > .pk-btn")
    ;(reset ?? edit)?.focus()
  }, [next])

  return (
    <Section title="Master">
      <div ref={root} className="pk-insp-master-sec">
        <div className="pk-insp-master">
          <Select
            aria-label="Master"
            selectedKey={master ?? NONE}
            onSelectionChange={(k) => {
              if (k !== null) onMaster(k === NONE ? null : String(k))
            }}
          >
            {masters.map((m) => (
              <ListBoxItem key={m.id} id={m.id} textValue={masterWord(m)}>
                {masterWord(m)}
              </ListBoxItem>
            ))}
            <ListBoxItem id={NONE} textValue="None">
              None
            </ListBoxItem>
          </Select>
          <Button form="command" size={28} isDisabled={master === null} onPress={onEdit}>
            Edit master
          </Button>
        </div>
        {shown.length > 0 ? (
          <>
            <div id={headId} className="pk-insp-subhead">
              Changed on this spread
            </div>
            <ul className="pk-insp-changes" aria-labelledby={headId}>
              {shown.map((c, i) => (
                <li
                  key={c.id}
                  className="pk-insp-change"
                  data-hover={c.id === live ? "" : undefined}
                  onPointerEnter={() => setHover(c.id)}
                  onPointerLeave={() => setHover((h) => (h === c.id ? null : h))}
                  onFocus={() => setFocus(c.id)}
                  onBlur={() => setFocus((f) => (f === c.id ? null : f))}
                >
                  <span className="pk-insp-change-text">
                    <span>{c.what}</span>
                    <em>{c.how}</em>
                  </span>
                  <TooltipTrigger>
                    <AriaButton
                      className="pk-insp-reset"
                      data-id={c.id}
                      aria-label={`Reset ${c.what} to master`}
                      onPress={() => {
                        setNext({ id: shown[i + 1]?.id ?? null })
                        onReset(c.id)
                      }}
                    >
                      <Icon name="reset" />
                    </AriaButton>
                    {/* the inspector's right edge stands 16 px from the window's: React Aria's 12 px keep would
                        pull the tooltip 2 px short of its place */}
                    <Tooltip
                      label="Reset to master"
                      offset={8}
                      placement="top end"
                      crossOffset={TIP_PAST}
                      containerPadding={8}
                    />
                  </TooltipTrigger>
                </li>
              ))}
            </ul>
            <div className="pk-insp-links">
              <Link onPress={onResetAll}>Reset to master</Link>
            </div>
          </>
        ) : null}
      </div>
    </Section>
  )
}
