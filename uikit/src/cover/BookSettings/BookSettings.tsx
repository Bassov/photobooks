import { SHOPS } from "../demo/shops"
import { BookSettingsView, type BookSettingsViewProps } from "./BookSettingsView"

export { focusInside } from "./BookSettingsView"

export type BookSettingsProps = Omit<BookSettingsViewProps, "shops" | "pages" | "pagesTaken">

/** The kit's Book settings (`BookSettingsView`) on the sample library's shops. */
export function BookSettings(props: BookSettingsProps) {
  return <BookSettingsView {...props} shops={SHOPS} />
}
