import { createFlagStore } from './flagStore'

/** Kit `setTemplatePreview`: the layout tile under the pointer / focus. */
export interface TemplatePreview {
  spreadId: string
  /** A catalog template id or a saved layout id (`user-…`). */
  templateId: string
}

const preview = createFlagStore<TemplatePreview | null>(
  null,
  (a, b) => a?.spreadId === b?.spreadId && a?.templateId === b?.templateId,
)

export function setTemplatePreview(next: TemplatePreview | null): void {
  preview.set(next)
}

export const subscribeTemplatePreview = preview.subscribe

/** Previewed template on `spreadId`, else `''` (other spreads stay quiet). */
export function templatePreviewOn(spreadId: string): string {
  const current = preview.get()
  return current?.spreadId === spreadId ? current.templateId : ''
}
