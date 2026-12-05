import "./Spinner.css"

/** The 12 px busy ring set before a busy control's label (hand-off 4.3). Decorative: the label
 *  names the action ("Saving PDF…"). Its ring colour follows the control (`currentColor`). */
export function Spinner({ className }: { className?: string }) {
  return <i className={className ? `pk-spinner ${className}` : "pk-spinner"} aria-hidden="true" />
}
