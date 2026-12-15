import { lazy, Suspense } from 'react'

// The specimen (`?specimen`) is a page of its own: its chunk never loads with
// the product.
const SpecimenPage = lazy(() =>
  import('./SpecimenPage').then(({ SpecimenPage }) => ({
    default: SpecimenPage,
  })),
)

/** The specimen page, loaded on its own. */
export function SpecimenRoot() {
  return (
    <Suspense fallback={null}>
      <SpecimenPage />
    </Suspense>
  )
}
