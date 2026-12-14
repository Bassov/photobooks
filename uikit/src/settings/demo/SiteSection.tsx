import { SiteFields } from "../Site/SiteFields"
import type { SiteValues } from "./words"

/** Site (hand-off 4.6, `14h`, `52` figs 2, 3; spec 4.5) on the sample's values: `SiteFields` with the three values
 *  kept by the page. */
export function SiteSection({
  site,
  onKeep,
  typing,
}: {
  site: SiteValues
  onKeep: (site: SiteValues) => void
  typing?: "intro"
}) {
  return (
    <SiteFields
      values={site}
      onKeep={(patch) => {
        onKeep({ ...site, ...patch })
      }}
      typing={typing}
    />
  )
}
