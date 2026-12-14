import './NotRebuilt.css'
import { EmptyState, Link } from './kit'

/** The same address with `ui=old`; other query parts and the hash kept. */
function presentInterfaceHref(href: string): string {
  const url = new URL(href)
  url.searchParams.set('ui', 'old')
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * Scaffolding for a surface the new tree does not have yet (Spec rd-prod-w0
 * §4.4): the kit's empty state with one way back to the present interface.
 */
export function NotRebuilt() {
  return (
    <EmptyState
      title="This screen is not rebuilt yet"
      text="The new interface does not have it so far. The present one does."
      action={
        <Link href={presentInterfaceHref(window.location.href)}>
          Open the present interface
        </Link>
      }
    />
  )
}
