import { SectionHost } from '../../../masters/SectionHost'

/** The Spread panel's Master section above its Grid (Spec rd-prod-w4 §5, P31c). */
export function Master({ spreadId }: { spreadId: string }) {
  return <SectionHost spreadId={spreadId} />
}
