import type { ReactNode } from "react"
import { Text } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./FieldMessage.css"

/** What is wrong, said in ink with the filled triangle; no colour (Studio kit.css `.k-msg`).
 *  Inside a React Aria field it is the field's error message: the field points at it with
 *  `aria-describedby` (`Field` renders it from its `message` prop). */
export function FieldMessage({ children }: { children: ReactNode }) {
  return (
    <Text slot="errorMessage" elementType="div" className="pk-msg">
      <Icon name="tri" />
      <span>{children}</span>
    </Text>
  )
}
