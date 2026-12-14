import type { HTMLAttributes, ReactNode } from "react"
import {
  Header,
  ListBox as AriaListBox,
  ListBoxItem as AriaListBoxItem,
  ListBoxSection as AriaListBoxSection,
  Separator,
  type ListBoxItemProps as AriaListBoxItemProps,
  type ListBoxProps as AriaListBoxProps,
} from "react-aria-components"
import { Icon, type IconName } from "../Icon/Icon"
import "./ListBox.css"

export interface ListBoxProps<T extends object> extends Omit<AriaListBoxProps<T>, "className" | "style"> {
  className?: string
  /** Width in px when the list stands on its own (default 248, the menu's); a select's list is
   *  as wide as its field. */
  width?: number
}

/** A list to choose from: the menu's look (Studio kit.css `.k-menu`, `.k-mi`, `.k-mh`, `.k-msep`).
 *  The list of a `Select`; also stands on its own (give it an `aria-label`). Arrow keys, Home / End
 *  and type-ahead from React Aria. */
export function ListBox<T extends object>({ className, width, ...props }: ListBoxProps<T>) {
  return (
    <AriaListBox
      {...props}
      className={className ? `pk-list ${className}` : "pk-list"}
      {...(width ? { style: { width } } : {})}
    />
  )
}

export interface ListBoxItemProps extends Omit<AriaListBoxItemProps, "children" | "className" | "style"> {
  /** The row's words. */
  children: string
  /** A 16 px mark at the left (`--ink-2`). */
  mark?: IconName
  /** A specimen's forced state: `hover` (the row in focus looks the same). */
  "data-force"?: string
}

/** One row, 28 tall; the chosen row has the 13 px tick at the right. */
export function ListBoxItem({ children, mark, textValue, ...props }: ListBoxItemProps) {
  return (
    <AriaListBoxItem {...props} textValue={textValue ?? children} className="pk-list-row">
      {({ isSelected }) => (
        <>
          {mark ? <Icon name={mark} className="pk-list-mark" /> : null}
          <span className="pk-list-text">{children}</span>
          {isSelected ? <Icon name="tick" className="pk-list-tick" /> : null}
        </>
      )}
    </AriaListBoxItem>
  )
}

/** A group of rows under a heading (26 tall, 11.5 / 500 `--ink-3`); the heading scrolls with them. */
export function ListBoxSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AriaListBoxSection className="pk-list-sec">
      {/* a div, not <header>: the page's one header is the kit's bar */}
      <Header className="pk-list-head" render={(p) => <div {...(p as HTMLAttributes<HTMLDivElement>)} />}>
        {title}
      </Header>
      {children}
    </AriaListBoxSection>
  )
}

/** A rule between rows: 1 px `--hair`, 5 px above and below. */
export function ListBoxRule() {
  return <Separator className="pk-list-rule" />
}
