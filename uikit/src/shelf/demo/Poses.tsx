import { lazy, Suspense } from "react"
import type { PoseName } from "../site/book3d"

// The book object and the sample library load with the scenario, not with the kit.
const PoseStage = lazy(() => import("./PoseStage"))

/** One book, `Ruby`, in one pose, in a 1440 × 900 site box (the hidden feature `shelf-book`, item H1). */
export function Poses({ pose }: { pose: PoseName }) {
  return (
    <Suspense fallback={null}>
      <PoseStage pose={pose} />
    </Suspense>
  )
}
