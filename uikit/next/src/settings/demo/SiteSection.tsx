import { TextArea } from "../../ui/TextArea/TextArea"
import { TextField } from "../../ui/TextField/TextField"
import { SettingsRows, settingsRow } from "../SettingsRows/SettingsRows"
import { SITE } from "./words"

/** Site at rest (hand-off 4.6, `14h`): three rows, the Intro an area of three lines at least. Keeping on leave
 *  and Enter, the count and its limit, the empty fields' placeholders following Author are T2. */
export function SiteSection() {
  const { title, author, intro } = SITE
  return (
    <SettingsRows>
      <TextField
        {...settingsRow}
        label={title.label}
        hint={title.hint}
        defaultValue={title.value}
        placeholder={title.empty}
      />
      <TextField
        {...settingsRow}
        label={author.label}
        hint={author.hint}
        defaultValue={author.value}
        placeholder={author.empty}
      />
      <TextArea
        {...settingsRow}
        label={intro.label}
        hint={intro.hint}
        defaultValue={intro.value}
        placeholder={intro.empty}
      />
    </SettingsRows>
  )
}
