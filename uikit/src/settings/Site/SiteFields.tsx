import { useRef } from "react"
import { TextArea } from "../../ui/TextArea/TextArea"
import { TextField } from "../../ui/TextField/TextField"
import { SettingsRows, settingsRow } from "../SettingsRows/SettingsRows"
import { useKept } from "../useKept"
import { SITE, type SiteValues } from "../words"

/** A line break typed or pasted becomes a space; at the limit typing stops (hand-off 4.6). */
const oneLine = (text: string) => text.replace(/\r\n|[\r\n]/g, " ").slice(0, SITE.intro.max)

/** The Intro's line under the area: what it is for, and at its right end the count, part of the description
 *  (spec 4.5); from 150 the count is ink 600. */
function IntroHint({ n }: { n: number }) {
  const { hint, near, count } = SITE.intro
  return (
    <>
      <span className="pk-set-hint-words">{hint}</span>
      <span className="pk-set-count" data-near={n >= near || undefined}>
        {count(n)}
      </span>
    </>
  )
}

/** The hidden status line (spec 4.5): says what is left once, when the count reaches 150. Out of the grid's flow. */
function IntroLeft({ n }: { n: number }) {
  const { near, max, left } = SITE.intro
  return (
    <span className="pk-set-said" role="status">
      {n >= near ? left(max - near) : ""}
    </span>
  )
}

export interface SiteFieldsProps {
  /** The three values as kept. */
  values: SiteValues
  /** Keeps one field's new value (on leave and Enter, only when it changed). */
  onKeep: (patch: Partial<SiteValues>) => void
  /** The field in hand when the column opens (`52` fig 3): focused, the caret after its last word. */
  typing?: "intro" | undefined
  /** The most characters the Site title takes. None: no limit. */
  titleMax?: number | undefined
  /** The most characters the Author takes. None: no limit. */
  authorMax?: number | undefined
}

/** Site's column (hand-off 4.6, `14h`, `52` figs 2, 3; spec 4.5): three rows kept on leave and Enter (spec 4.2).
 *  Empty, each field shows what the site says instead; the Intro's follows Author as it is kept. */
export function SiteFields({ values, onKeep, typing, titleMax, authorMax }: SiteFieldsProps) {
  const { title, author, intro } = SITE
  const keep = (key: keyof SiteValues) => (value: string) => {
    onKeep({ [key]: value })
  }
  const titleField = useKept({ kept: values.title, onKeep: keep("title") })
  const authorField = useKept({ kept: values.author, onKeep: keep("author") })
  const introField = useKept({ kept: values.intro, onKeep: keep("intro") })
  const inHand = useRef(false)
  return (
    <SettingsRows>
      <TextField
        {...settingsRow}
        {...titleField.field}
        {...(titleMax === undefined ? {} : { maxLength: titleMax })}
        label={title.label}
        hint={title.hint}
        placeholder={title.empty}
      />
      <TextField
        {...settingsRow}
        {...authorField.field}
        {...(authorMax === undefined ? {} : { maxLength: authorMax })}
        label={author.label}
        hint={author.hint}
        placeholder={author.empty}
      />
      <TextArea
        {...settingsRow}
        {...introField.field}
        onChange={(v) => {
          introField.field.onChange(oneLine(v))
        }}
        maxLength={intro.max}
        autoFocus={typing === "intro"}
        onFocus={(e) => {
          // the Intro in hand: the caret after its last word, as `52` fig 3 draws it
          if (typing !== "intro" || inHand.current) return
          inHand.current = true
          const end = e.target.value.length
          e.target.setSelectionRange(end, end)
        }}
        label={intro.label}
        hint={<IntroHint n={introField.value.length} />}
        placeholder={intro.empty(values.author)}
      />
      <IntroLeft n={introField.value.length} />
    </SettingsRows>
  )
}
