import type { ReactNode } from "react"
import type { Bold } from "../words"

/** A sentence of `words.ts` as the status line draws it: the middle part in <b>. */
export const bolded = ({ lead, bold, tail }: Bold): ReactNode => (
  <>
    {lead}
    <b>{bold}</b>
    {tail}
  </>
)
