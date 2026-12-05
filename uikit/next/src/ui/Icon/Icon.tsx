import { ICONS16, ICONS24, type IconName } from "./icons"

export type { IconName }

/** One icon of the kit's module, drawn in currentColor. Its size comes from the control's CSS
 *  (`svg` is 16 px by default). Decorative: the control carries the word. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
  const big = name in ICONS24
  const d = big ? ICONS24[name as keyof typeof ICONS24] : ICONS16[name as keyof typeof ICONS16]
  return (
    <svg
      viewBox={big ? "0 0 24 24" : "0 0 16 16"}
      aria-hidden="true"
      className={className}
      data-icon={name}
      style={big ? { strokeWidth: 2 } : undefined}
      // Constant drawings from ./icons, never user data.
      dangerouslySetInnerHTML={{ __html: d }}
    />
  )
}
