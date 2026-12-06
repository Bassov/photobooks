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
   prop (rd-masters M14 feeds them from its own changes). */

const NONE = "none"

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
}

export function MasterSection({ masters, master, onMaster, changes, onReset, onResetAll, onEdit }: MasterSectionProps) {
  const shown = master === null ? [] : changes
  return (
    <Section title="Master">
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
          <div className="pk-insp-subhead">Changed on this spread</div>
          {shown.map((c) => (
            <div key={c.id} className="pk-insp-change">
              <span className="pk-insp-change-text">
                <span>{c.what}</span>
                <em>{c.how}</em>
              </span>
              <TooltipTrigger>
                <AriaButton
                  className="pk-insp-reset"
                  aria-label={`Reset to master: ${c.what}`}
                  onPress={() => {
                    onReset(c.id)
                  }}
                >
                  <Icon name="reset" />
                </AriaButton>
                <Tooltip label="Reset to master" offset={8} />
              </TooltipTrigger>
            </div>
          ))}
          <div className="pk-insp-links">
            <Link onPress={onResetAll}>Reset to master</Link>
          </div>
        </>
      ) : null}
    </Section>
  )
}
