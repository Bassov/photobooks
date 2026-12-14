import type { Ref } from "react"
import type { Selection } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { ChipTrigger } from "../../ui/Chip/Chip"
import { Icon } from "../../ui/Icon/Icon"
import { Menu, MenuItem, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { SearchField } from "../../ui/SearchField/SearchField"
import { UNDER } from "../float"
import { FolderName } from "../FolderName/FolderName"
import { type SortKey, SORTS, sortWord } from "./sort"
import "./BooksHead.css"

export interface BooksHeadProps {
  /** The library folder's name and its path line. */
  folder: { name: string; path: string }
  sort: SortKey
  onSort: (key: SortKey) => void
  /** The sort's list open at the start (a scenario). */
  sortOpen?: boolean
  /** A click on the folder's name (the question of stage item S6). */
  onChangeFolder?: () => void
  /** What is typed in the search (spec 4.2): the field is controlled when given. */
  query?: string
  /** Every keystroke in the search, × and Esc (`""`). */
  onSearch?: (text: string) => void
  /** `New book…`: makes a book from a folder. */
  onNewBook: () => void
  /** The row's root (the owner finds the search's input in it to give it the focus). */
  ref?: Ref<HTMLDivElement>
  /** The library folder is being read (spec 4.2): the search, the sort and `New book…` are off; the
   *  folder's name stays live. */
  reading?: boolean
}

/** Start's heading row (spec rd-start 3 `BooksHead`, Studio `.k-books-h`): `Your books` and the line
 *  `Kept in` the folder's name; the search, the sort and `New book…` at the right. */
export function BooksHead({
  folder,
  sort,
  onSort,
  sortOpen = false,
  onChangeFolder,
  query,
  onSearch,
  onNewBook,
  ref,
  reading = false,
}: BooksHeadProps) {
  const pick = (keys: Selection) => {
    if (keys === "all") return
    const [key] = keys
    if (key === "edited" || key === "title" || key === "created") onSort(key)
  }
  return (
    <div ref={ref} className="pk-bookshead">
      <div className="pk-bookshead-t">
        <h1>Your books</h1>
        <p>
          <span>Kept in</span>
          <FolderName name={folder.name} path={folder.path} onPress={onChangeFolder} />
          <span className="pk-bookshead-drop">To start another, drop a folder of photos anywhere in this window.</span>
        </p>
      </div>
      <SearchField
        className="pk-bookshead-search"
        aria-label="Search books"
        placeholder="Search books"
        {...(query !== undefined ? { value: query } : {})}
        {...(onSearch ? { onChange: onSearch } : {})}
        isDisabled={reading}
        // a scenario that starts typed (B07, B08) starts with the caret in the field, as `01d` draws it
        autoFocus={Boolean(query)}
      />
      <MenuTrigger defaultOpen={sortOpen}>
        <ChipTrigger aria-label={`Sort: ${sortWord(sort)}`} isDisabled={reading}>
          <Icon name="sort" />
          <span>{sortWord(sort)}</span>
        </ChipTrigger>
        {/* the list: 168 wide, 8 px under the chip, left edges in line (spec 4.2) */}
        <FloatingPopover className="pk-menu-pop" placement="bottom start" offset={UNDER}>
          <Menu
            standing
            width={168}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[sort]}
            onSelectionChange={pick}
          >
            {SORTS.map(([key, word]) => (
              <MenuItem key={key} id={key}>
                {word}
              </MenuItem>
            ))}
          </Menu>
        </FloatingPopover>
      </MenuTrigger>
      <Button form="main" className="pk-bookshead-new" onPress={onNewBook} isDisabled={reading}>
        <Icon name="plus" />
        New book…
      </Button>
    </div>
  )
}
