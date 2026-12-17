import { useEffect, useLayoutEffect } from 'react'
import { registerKeymap } from '../../../../editor/editorKeymap'
import { getView } from '../../state/view'
import { choose, selectKeys } from '../select/usePress'

/**
 * Design's Select (Spec rd-prod-w3 §7 P23a): the picked frames start as the view's pick (Arrange's photo), and
 * Select's keys live while Design shows a spread. The press is `select/usePress` on the kit's `DesignTable`, the
 * lines `select/SelectLayer` over the paper; this slot draws nothing.
 */
export function Select({ spreadId }: { spreadId: string }) {
  // before the first paint: a set left from an earlier visit gives way to the view's pick
  useLayoutEffect(() => {
    const { pickedFrame } = getView()
    choose(spreadId, pickedFrame === null ? [] : [pickedFrame])
  }, [spreadId])
  useEffect(() => registerKeymap(selectKeys()), [])
  return null
}
