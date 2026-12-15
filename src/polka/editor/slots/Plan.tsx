import { PlanHost } from '../../plan/PlanHost'
import { CarryLayer } from '../spread/CarryLayer'

/** The whole book on the table (Spec rd-prod-w2 §4, §7 P11b); photos carried into a gap of it (§9 P13). */
export function Plan() {
  return (
    <>
      <PlanHost />
      <CarryLayer />
    </>
  )
}
