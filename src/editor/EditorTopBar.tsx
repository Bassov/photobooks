import {
  isBookSettingsSelected,
  setBookSettingsSelected,
  subscribeBookSettingsSelection,
} from './bookSettingsSelection'
import { setCoverSelected } from './coverSelection'
import type { Key } from 'react-aria-components'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Button } from '../ui/Button'
import '../ui/Button.css'
import { Icon } from '../ui/Icon'
import {
  Menu,
  MenuItem,
  MenuKeyboard,
  MenuPopover,
  MenuSeparator,
  MenuTrigger,
} from '../ui/Menu'
import { IconButton } from '../ui/IconButton'
import { Status } from '../ui/Status'
import '../ui/Toolbar.css'
import './EditorTopBar.css'
import { displayBookTitle } from '../project'
import { formatZoomPercent, physicalZoom } from './camera'
import {
  getCameraCommands,
  getCommittedZoom,
  getLiveZoom,
  subscribeCommitted,
  subscribeLive,
} from './cameraStore'
import { isChromeBusy } from './editorChromeDisabled'
import {
  bookSizeLine,
  toggleEditorPanel,
  zoomChromeLabel,
  type EditorPanels,
} from './editorChromePanels'
import { BAR, FIELD, SUB, T } from './editorChromeTokens'
import { ChromeButton } from './ChromeButton'
import { ExportSiteButton } from './export/ExportSiteButton'
import { PrintButton } from './print/PrintButton'
import { PanelToggles } from './EditorFrame'
import { EditorSettings } from './EditorSettings'
import { EditorToolGroup } from './EditorToolGroup'
import { PublishButton } from './publish/PublishButton'
import type { SettingsSectionId } from './settingsScreenModel'
import { GridToggle } from './GridToggle'
import { SnapToggle } from './SnapToggle'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  getSpreadIdsSnapshot,
  redoBook,
  subscribeBookStore,
  subscribeHistory,
  undoBook,
} from './bookStore'
import { installEditorHistoryShortcut } from './installEditorHistoryShortcut'
import {
  installEditorLeaveSave,
  installEditorSaveShortcut,
} from './installEditorSaveShortcut'
import {
  getProjectSessionSnapshot,
  leaveEditorForLibrary,
  regrantLibrary,
  regrantPhotoFolder,
  subscribeProjectSession,
} from './projectSession'
import {
  allowAccessPhotoFolderLabel,
  getPhotoRootSessionSnapshot,
  subscribePhotoRootSession,
} from './photoRootSession'
import { saveIndicatorLabel } from './saveIndicatorLabel'
import type { ChromeImportApi } from './useChromeImport'

function readActiveBook() {
  return getBookStoreSnapshot().book
}

function readSpreadCount() {
  return getSpreadIdsSnapshot().length
}

function BookMetaChrome({ saveLabel }: { saveLabel: string | null }) {
  const book = useSyncExternalStore(
    subscribeBookStore,
    readActiveBook,
    readActiveBook,
  )
  const title = displayBookTitle(book.title)
  const sizeLine = bookSizeLine({
    widthMm: book.settings.trim.widthMm,
    heightMm: book.settings.trim.heightMm,
    spreads: book.spreads.length,
    saveLabel,
  })
  const open = useSyncExternalStore(
    subscribeBookSettingsSelection,
    isBookSettingsSelected,
    isBookSettingsSelected,
  )
  // Kit TopBar: the title and its size line are one button; the size line
  // collapses first, then the title, so the block stays on one line.
  return (
    <button
      type="button"
      className="e7-title ml-1 flex h-8 min-w-0 items-baseline gap-2 overflow-hidden rounded-md border-0 px-2.5 pt-1.5 pb-0"
      aria-pressed={open}
      aria-label="Book settings"
      title="Book settings"
      onClick={() => {
        // Kit toggle: a second click while open closes Book settings.
        if (open) {
          setBookSettingsSelected(false)
          return
        }
        setCoverSelected(false)
        setBookSettingsSelected(true)
      }}
    >
      <span
        className="min-w-0 truncate text-md"
        style={{ fontFamily: 'var(--font-heading)', color: T }}
        data-testid="book-title"
        title={title}
      >
        <em>{title}</em>
      </span>
      <span
        className="min-w-0 shrink-[999] truncate text-sm tabular-nums"
        style={{ color: SUB }}
        data-testid="book-size"
      >
        {sizeLine}
      </span>
    </button>
  )
}

function HistoryChrome() {
  const { canUndo, canRedo, undoLabel, redoLabel } = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getHistorySnapshot,
  )
  return (
    <div className="ml-2 flex shrink-0 items-center" style={{ color: SUB }}>
      <IconButton
        label={
          undoLabel !== null
            ? `Undo “${undoLabel}” (Ctrl+Z)`
            : 'Nothing to undo'
        }
        data-testid="undo"
        isDisabled={!canUndo}
        onPress={undoBook}
      >
        <Icon name="undo" size={16} />
      </IconButton>
      <IconButton
        label={
          redoLabel !== null
            ? `Redo “${redoLabel}” (Shift+Ctrl+Z)`
            : 'Nothing to redo'
        }
        data-testid="redo"
        isDisabled={!canRedo}
        onPress={redoBook}
      >
        <Icon name="redo" size={16} />
      </IconButton>
    </div>
  )
}

function ZoomChrome() {
  const live = useSyncExternalStore(subscribeLive, getLiveZoom, getLiveZoom)
  const committed = useSyncExternalStore(
    subscribeCommitted,
    getCommittedZoom,
    getCommittedZoom,
  )
  const zoom = live || committed
  const label = zoomChromeLabel(
    zoom,
    getCameraCommands()?.fitSpreadZoom() ?? null,
  )
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== '0' || !(event.ctrlKey || event.metaKey)) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement)
      ) {
        return
      }
      event.preventDefault()
      getCameraCommands()?.fitSpread()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])
  const onAction = (key: Key): void => {
    const commands = getCameraCommands()
    if (commands === null) return
    if (key === 'fit-spread') commands.fitSpread()
    else if (key === 'fit-width') commands.fitWidth()
    else if (key === '100') commands.actualSize()
    else commands.zoomTo((physicalZoom() * Number(key)) / 100)
  }
  return (
    <div className="flex items-center gap-0.5 text-sm" style={{ color: SUB }}>
      <IconButton
        label="Zoom out (Ctrl −)"
        size="sm"
        data-testid="zoom-out"
        onPress={() => {
          getCameraCommands()?.zoomStep(-1)
        }}
      >
        <Icon name="minus" size={16} />
      </IconButton>
      <MenuTrigger>
        <Button
          variant="ghost"
          size="sm"
          className="editor-zoom-menu gap-1 px-2 text-sm tabular-nums text-muted-foreground"
          aria-label="Zoom"
          data-testid="zoom-menu"
        >
          <span
            data-testid="zoom-label"
            data-zoom-percent={formatZoomPercent(zoom)}
          >
            {label}
          </span>
          <Icon name="chevronDown" size={14} className="opacity-50" />
        </Button>
        <MenuPopover placement="bottom end" className="w-48">
          <Menu onAction={onAction}>
            <MenuItem id="fit-spread">
              Fit spread <MenuKeyboard>Ctrl+0</MenuKeyboard>
            </MenuItem>
            <MenuItem id="fit-width">Fit width</MenuItem>
            <MenuItem id="100">100%</MenuItem>
            <MenuItem id="150">150%</MenuItem>
            <MenuItem id="200">200%</MenuItem>
            <MenuItem id="400">400%</MenuItem>
            <MenuSeparator />
            <MenuItem id="50">50%</MenuItem>
          </Menu>
        </MenuPopover>
      </MenuTrigger>
      <IconButton
        label="Zoom in (Ctrl +)"
        size="sm"
        data-testid="zoom-in"
        onPress={() => {
          getCameraCommands()?.zoomStep(1)
        }}
      >
        <Icon name="plus" size={16} />
      </IconButton>
    </div>
  )
}

export function EditorTopBar({
  chromeImport,
  panels,
  onPanelsChange,
  onPresent,
  onSettingsOpenChange,
}: {
  chromeImport: ChromeImportApi
  panels: EditorPanels
  onPanelsChange: (next: EditorPanels) => void
  onPresent: () => void
  /** Settings covers the editor: the shell goes inert under it (as Preview). */
  onSettingsOpenChange?: (open: boolean) => void
}) {
  const spreadCount = useSyncExternalStore(
    subscribeBookStore,
    readSpreadCount,
    readSpreadCount,
  )
  const project = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  const photoRoot = useSyncExternalStore(
    subscribePhotoRootSession,
    getPhotoRootSessionSnapshot,
    getPhotoRootSessionSnapshot,
  )

  useEffect(
    () => installEditorSaveShortcut(project.libraryOpen),
    [project.libraryOpen],
  )

  useEffect(() => installEditorHistoryShortcut(), [])

  useEffect(() => installEditorLeaveSave(), [])

  // The section Settings opens on (Publish → Hosting), `null` while closed.
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionId | null>(null)
  const openSettings = (section: SettingsSectionId) => {
    setSettingsSection(section)
    onSettingsOpenChange?.(true)
  }
  // Back to the book: commit (the editor is no longer inert), then focus ⚙.
  const closeSettings = () => {
    flushSync(() => {
      setSettingsSection(null)
      onSettingsOpenChange?.(false)
    })
    document
      .querySelector<HTMLElement>('[data-testid="editor-settings-open"]')
      ?.focus()
  }
  const libraryReady = project.libraryOpen
  const writeBlocked = project.accessPhase === 'locked-elsewhere'
  const pickerBusy = chromeImport.pickerBusy
  const chromeBusy = isChromeBusy(
    pickerBusy,
    project.actionBusy,
    project.restorePending,
  )

  const saveMeta =
    libraryReady && !writeBlocked
      ? saveIndicatorLabel(project.savePhase, project.dirty).toLowerCase()
      : null

  return (
    <header
      className="editor-chrome editor-top-grid relative z-10 h-12 shrink-0 items-center px-3"
      style={{ background: BAR, color: T }}
      data-testid="editor-bar"
    >
      <div className="editor-top-start flex min-w-0 max-w-full items-center gap-2">
        <ChromeButton
          className="editor-library-link h-8 shrink-0 text-sm"
          style={{ color: SUB, background: 'transparent' }}
          data-testid="go-library"
          aria-label="Library"
          onClick={() => {
            void leaveEditorForLibrary()
          }}
          disabled={chromeBusy}
        >
          <Icon name="chevronLeft" size={16} />
          Library
        </ChromeButton>
        <BookMetaChrome saveLabel={saveMeta} />
        <HistoryChrome />
      </div>

      <div
        role="toolbar"
        aria-label="Editor"
        className="editor-top-bar pb-toolbar flex min-w-0 items-center gap-1"
      >
        {project.accessPhase === 'permission-required' ? (
          <Button
            size="sm"
            data-testid="regrant-library"
            isDisabled={chromeBusy}
            onPress={() => {
              void regrantLibrary()
            }}
          >
            Grant access
          </Button>
        ) : null}
        {photoRoot.photoAccessPhase === 'permission-required' ? (
          <Button
            size="sm"
            data-testid="regrant-photo-folder"
            isDisabled={chromeBusy}
            onPress={() => {
              void regrantPhotoFolder()
            }}
          >
            {allowAccessPhotoFolderLabel(photoRoot.photoFolderLabel)}
          </Button>
        ) : null}
        {writeBlocked ? (
          <Status className="book-lock-banner" data-testid="book-lock-banner">
            This book is open in another tab
          </Status>
        ) : null}
        {chromeImport.inputs}
        <EditorToolGroup />
        <SnapToggle />
        <GridToggle />
      </div>

      <div className="editor-top-end flex items-center gap-2">
        <ZoomChrome />
        <PanelToggles
          panels={panels}
          onToggle={(key) => {
            onPanelsChange(toggleEditorPanel(panels, key))
          }}
        />
        <div className="flex items-center gap-1.5">
          <ChromeButton
            className="editor-top-pill h-8 gap-1.5 text-sm font-medium"
            style={{ background: FIELD, color: T }}
            data-testid="present"
            disabled={spreadCount === 0}
            title="Preview site"
            onClick={onPresent}
          >
            <Icon name="eye" size={16} />
            Preview
          </ChromeButton>
          <ChromeButton
            className="editor-top-pill h-8 text-sm font-medium"
            style={{ background: FIELD, color: T }}
            data-testid="editor-settings-open"
            aria-label="Settings"
            title="Settings"
            onClick={() => {
              openSettings('library')
            }}
          >
            <Icon name="settings" size={16} />
          </ChromeButton>
          <ExportSiteButton disabled={spreadCount === 0 || writeBlocked} />
          <PrintButton disabled={spreadCount === 0 || writeBlocked} />
          <PublishButton
            disabled={spreadCount === 0 || writeBlocked}
            onOpenHosting={() => {
              openSettings('hosting')
            }}
          />
        </div>
      </div>
      {/* A body portal: inside the header's z-10 stacking context the
          canvas chrome (layout-cycle pill, z 20) painted over Settings. */}
      {settingsSection === null
        ? null
        : createPortal(
            <EditorSettings
              libraryPath={project.libraryLabel ?? 'Library'}
              changeDisabled={chromeBusy}
              initialSection={settingsSection}
              onClose={closeSettings}
            />,
            document.body,
          )}
    </header>
  )
}
