/** Main "整理 / Organize" tab view: VS Code-style left plugin column + right collapsible category list workspace. */
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import type { BundleInfo, PluginInfo } from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import {
  Button,
  IconChevronDownOutlineRegular,
  IconChevronRightOutlineRegular,
  IconCloseOutlineRegular,
  IconEditOutlineRegular,
  IconEllipsisOutlineRegular,
  IconFolderCloseRegular,
  IconFolderOpenOutlineRegular,
  IconPlusOutlineRegular,
  IconSearchOutlineRegular,
  IconTrashOutlineRegular,
  Input,
  Menu,
  Modal,
  SegmentedControl,
  StateDot,
  Switch,
  Tag,
  Toast,
  Tooltip,
  type MenuEntry,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { OrganizeClientContext } from './context.ts'
import { readOfficialBundles } from './snapshot.ts'
import { DragGripIcon, PluginEntryArtwork, type CustomItemArtworkRenderer } from './artwork.tsx'
import {
  addCategory,
  assignPluginToCategory,
  buildPluginCatalog,
  categoryIdsForPlugin,
  clampSidebarWidth,
  COMPUTER_USE_ITEM_ID,
  DEFAULT_SIDEBAR_WIDTH,
  deleteCategories,
  deleteCategory,
  filterPlugins,
  groupSidebarPlugins,
  insertPluginIntoCategory,
  isCategoryItemsLocked,
  loadOrganizeState,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  movePluginBetweenCategories,
  ORGANIZE_ITEM_ID,
  ORGANIZE_PACKAGE_NAME,
  readOrganizeSidebarWidth,
  removePluginFromCategory,
  renameCategory,
  reorderCategories,
  saveOrganizeState,
  syncPresetCategories,
  toggleCategoryCollapsed,
  togglePluginInCategory,
  writeOrganizeSidebarWidth,
  type BuiltinSlotItem,
  type DesktopBuiltinPluginInput,
  type DropPosition,
  type OrganizeCategory,
  type OrganizeFilter,
  type OrganizePluginEntry,
  type OrganizeState,
  type SidebarPluginGroupKey,
} from './store.ts'

const COMPUTER_USE_PROVIDER = '@deepseek-ai/dsh-experimental-computer-use-cua-driver-native'
const POINTER_DRAG_THRESHOLD_PX = 5

type Translate = (zhText: string, enText: string) => string

interface CategoryDialogState {
  readonly mode: 'create' | 'rename'
  readonly categoryId?: string
  readonly initialPluginId?: string
  readonly value: string
}

interface SlotLedgerEntry {
  readonly options?: {
    readonly id?: string
    readonly key?: string
    readonly label?: unknown
  }
  readonly inject?: () => { readonly bundles?: readonly string[] } | undefined
}

function readSlotEntries(ctx: OrganizeClientContext, slotName: string): readonly SlotLedgerEntry[] {
  try {
    const slots = ctx.slots as {
      readonly entries?: (name: string) => readonly SlotLedgerEntry[]
      readonly _core?: { readonly entries?: (name: string) => readonly SlotLedgerEntry[] }
    } | undefined
    return slots?.entries?.(slotName) ?? slots?._core?.entries?.(slotName) ?? []
  } catch {
    return []
  }
}

function resolveLabel(label: unknown): string | undefined {
  if (typeof label === 'function') {
    const value = (label as () => unknown)()
    return typeof value === 'string' && value.length > 0 ? value : undefined
  }
  return typeof label === 'string' && label.length > 0 ? label : undefined
}

function readOfficialBuiltinItems(ctx: OrganizeClientContext): BuiltinSlotItem[] {
  const hiddenKeys = new Set(
    readSlotEntries(ctx, 'plugins.item.hidden')
      .map(entry => entry.options?.key)
      .filter((key): key is string => typeof key === 'string' && key.length > 0),
  )
  const items: BuiltinSlotItem[] = []
  for (const entry of readSlotEntries(ctx, 'plugins.item')) {
    const id = entry.options?.id
    if (!id || hiddenKeys.has(id)) continue
    const label = resolveLabel(entry.options?.label) ?? id
    items.push({ id, label })
  }
  return items
}

function readBetaGroupBundles(ctx: OrganizeClientContext, fallbackBetaBundles: readonly string[]): readonly string[] {
  const betaEntry = readSlotEntries(ctx, 'plugins.group').find(entry => entry.options?.id === 'beta')
  const injected = betaEntry?.inject?.()?.bundles
  if (Array.isArray(injected) && injected.length > 0) return injected
  return fallbackBetaBundles
}

/** Detect whether the host shell is DSH Next (Desktop Next), which owns the "next 预设" preset category. */
export function detectNextEdition(
  ctx: OrganizeClientContext,
  fallbackBetaBundles: readonly string[] = [],
): boolean {
  if (fallbackBetaBundles.length > 0) return true
  const groups = readSlotEntries(ctx, 'plugins.group')
  if (groups.some(entry => entry.options?.id === 'beta' || entry.options?.id?.startsWith('desktop-next'))) {
    return true
  }
  const items = readSlotEntries(ctx, 'plugins.item')
  if (items.some(entry => entry.options?.id === COMPUTER_USE_ITEM_ID || entry.options?.id?.startsWith('desktop-next-'))) {
    return true
  }
  const hidden = readSlotEntries(ctx, 'plugins.item.hidden')
  if (hidden.some(entry => entry.options?.key === COMPUTER_USE_ITEM_ID || entry.options?.key?.startsWith('desktop-next-'))) {
    return true
  }
  return false
}

type ActiveDrag =
  | { readonly kind: 'catalog-plugin'; readonly pluginId: string; readonly label: string }
  | { readonly kind: 'category'; readonly categoryId: string; readonly label: string }
  | { readonly kind: 'category-plugin'; readonly categoryId: string; readonly pluginId: string; readonly label: string }

interface ActivePointerDrag {
  readonly drag: ActiveDrag
  readonly clientX: number
  readonly clientY: number
}

type ActiveDrop =
  | { readonly kind: 'category-insert'; readonly categoryId: string; readonly position: DropPosition }
  | { readonly kind: 'category-assign'; readonly categoryId: string }
  | { readonly kind: 'item-insert'; readonly categoryId: string; readonly pluginId: string; readonly position: DropPosition }

function sameDrop(left: ActiveDrop | null, right: ActiveDrop | null): boolean {
  if (left === right) return true
  if (!left || !right || left.kind !== right.kind) return false
  if (left.kind === 'category-assign' && right.kind === 'category-assign') {
    return left.categoryId === right.categoryId
  }
  if (left.kind === 'category-insert' && right.kind === 'category-insert') {
    return left.categoryId === right.categoryId && left.position === right.position
  }
  if (left.kind === 'item-insert' && right.kind === 'item-insert') {
    return left.categoryId === right.categoryId
      && left.pluginId === right.pluginId
      && left.position === right.position
  }
  return false
}

function hitTestPointerDrop(
  drag: ActiveDrag,
  clientX: number,
  clientY: number,
  workspaceElement: HTMLElement | null,
): ActiveDrop | null {
  if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') return null
  const stack = document.elementsFromPoint(clientX, clientY)

  if (drag.kind === 'category') {
    const hoveredSection = stack.find(el => el instanceof HTMLElement && el.hasAttribute('data-category-id')) as HTMLElement | undefined
    if (hoveredSection) {
      const targetId = hoveredSection.dataset.categoryId
      if (!targetId || targetId === drag.categoryId) return null
      const rect = hoveredSection.getBoundingClientRect()
      const position: DropPosition = clientY < rect.top + rect.height / 2 ? 'before' : 'after'
      return { kind: 'category-insert', categoryId: targetId, position }
    }
    if (workspaceElement && stack.includes(workspaceElement)) {
      const sections = Array.from(workspaceElement.querySelectorAll<HTMLElement>('[data-category-id]'))
        .filter(el => el.dataset.categoryId !== drag.categoryId)
      if (sections.length === 0) return null
      let nearest = sections[0]!
      let bestDist = Infinity
      for (const section of sections) {
        const rect = section.getBoundingClientRect()
        const mid = rect.top + rect.height / 2
        const dist = Math.abs(clientY - mid)
        if (dist < bestDist) {
          bestDist = dist
          nearest = section
        }
      }
      const rect = nearest.getBoundingClientRect()
      const targetId = nearest.dataset.categoryId
      if (!targetId) return null
      return {
        kind: 'category-insert',
        categoryId: targetId,
        position: clientY < rect.top + rect.height / 2 ? 'before' : 'after',
      }
    }
    return null
  }

  // Dragging a plugin (from left list or from a category): check specific category items first for precise insertion.
  const hoveredItem = stack.find(el => el instanceof HTMLElement && el.hasAttribute('data-category-plugin')) as HTMLElement | undefined
  if (hoveredItem) {
    const targetPluginId = hoveredItem.dataset.categoryPlugin
    const targetCategoryId = hoveredItem.dataset.categoryParentId
    if (targetPluginId && targetCategoryId) {
      if (drag.kind === 'category-plugin' && drag.categoryId === targetCategoryId && drag.pluginId === targetPluginId) {
        return null
      }
      const rect = hoveredItem.getBoundingClientRect()
      const position: DropPosition = clientY < rect.top + rect.height / 2 ? 'before' : 'after'
      return { kind: 'item-insert', categoryId: targetCategoryId, pluginId: targetPluginId, position }
    }
  }

  const hoveredSection = stack.find(el => el instanceof HTMLElement && el.hasAttribute('data-category-id')) as HTMLElement | undefined
  if (hoveredSection) {
    const targetCategoryId = hoveredSection.dataset.categoryId
    if (!targetCategoryId) return null
    if (drag.kind === 'category-plugin' && drag.categoryId === targetCategoryId) return null
    return { kind: 'category-assign', categoryId: targetCategoryId }
  }

  return null
}

export interface OrganizePanelProps {
  readonly context: OrganizeClientContext
  readonly zh: boolean
  readonly betaBundles: readonly string[]
  readonly organizeDescriptionText: string
  readonly organizeEnabled: boolean
  readonly includeDesktopItems?: boolean
  readonly nextEdition?: boolean
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
  readonly onSetOrganizeEnabled?: (enabled: boolean) => void
  readonly openPackage?: (name: string) => void
}

export function OrganizePanel({
  context,
  zh,
  betaBundles,
  organizeDescriptionText,
  organizeEnabled,
  includeDesktopItems = true,
  nextEdition,
  renderItemArtwork,
  onSetOrganizeEnabled,
  openPackage,
}: OrganizePanelProps): ReactNode {
  const t: Translate = useCallback((cn, en) => (zh ? cn : en), [zh])
  const filterId = useId()
  const splitRef = useRef<HTMLDivElement | null>(null)
  const workspaceBodyRef = useRef<HTMLDivElement | null>(null)

  const [bundles, setBundles] = useState<readonly BundleInfo[]>(() => readOfficialBundles(context) ?? [])
  const [computerUseRow, setComputerUseRow] = useState<PluginInfo | undefined>(undefined)
  const [slotTick, setSlotTick] = useState(0)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(() => readOfficialBundles(context) === undefined)
  const [busyIds, setBusyIds] = useState<readonly string[]>([])
  const [batchBusyCategoryIds, setBatchBusyCategoryIds] = useState<readonly string[]>([])
  const [filter, setFilter] = useState<OrganizeFilter>('all')
  const [query, setQuery] = useState('')
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => readOrganizeSidebarWidth())
  const [resizingSidebar, setResizingSidebar] = useState(false)
  const [adjustMode, setAdjustMode] = useState(false)
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<readonly string[]>([])
  const [pointerDrag, setPointerDrag] = useState<ActivePointerDrag | null>(null)
  const [activeDrop, setActiveDrop] = useState<ActiveDrop | null>(null)
  const activeDropRef = useRef<ActiveDrop | null>(null)
  const suppressClickRef = useRef(false)
  const [dialog, setDialog] = useState<CategoryDialogState | null>(null)
  const [toast, setToast] = useState('')
  const pendingToggle = useRef(new Set<string>())
  const pendingBatch = useRef(new Set<string>())

  useEffect(() => {
    const reloadBundles = (): void => { setRevision(v => v + 1) }
    const reloadSlots = (): void => { setSlotTick(v => v + 1) }
    const disposers: (() => void)[] = []
    if (typeof context.remote?.$on === 'function') {
      disposers.push(context.remote.$on('plugin-manager/changed', reloadBundles))
    }
    if (typeof context.on === 'function') {
      disposers.push(context.on('connection/reset', reloadBundles))
    }
    const slots = (context as { readonly slots?: { readonly subscribe?: (name: string, fn: () => void) => () => void } }).slots
    if (typeof slots?.subscribe === 'function') {
      disposers.push(
        slots.subscribe('plugins.item', reloadSlots),
        slots.subscribe('plugins.item.hidden', reloadSlots),
        slots.subscribe('plugins.group', reloadSlots),
      )
    }
    return () => { for (const dispose of disposers) dispose() }
  }, [context])

  useEffect(() => {
    let disposed = false
    const pluginManager = context.remote?.pluginManager
    const loadBundles = typeof pluginManager?.listBundles === 'function'
      ? pluginManager.listBundles().then((result: { ok: true; value: BundleInfo[] } | { ok: false; error: { message: string } }) => {
        if (!disposed && result.ok) setBundles(result.value)
      }).catch(() => {})
      : Promise.resolve()
    const loadComputerUse = typeof pluginManager?.listPlugins === 'function'
      ? pluginManager.listPlugins().then((result: { ok: true; value: PluginInfo[] } | { ok: false; error: { message: string } }) => {
        if (!disposed && result.ok) {
          const rows = result.value.filter((item: PluginInfo) => item.moduleName === COMPUTER_USE_PROVIDER)
          setComputerUseRow(rows.length === 1 ? rows[0] : undefined)
        }
      }).catch(() => {})
      : Promise.resolve()
    void Promise.all([loadBundles, loadComputerUse]).finally(() => {
      if (!disposed) setLoading(false)
    })
    return () => { disposed = true }
  }, [context, revision])

  const officialItems = useMemo(() => readOfficialBuiltinItems(context), [context, slotTick, zh])
  const effectiveBetaBundles = useMemo(
    () => readBetaGroupBundles(context, betaBundles),
    [context, betaBundles, slotTick],
  )
  const hasNextComputerUseSlot = useMemo(() => (
    readSlotEntries(context, 'plugins.item').some(entry => entry.options?.id === COMPUTER_USE_ITEM_ID)
    || readSlotEntries(context, 'plugins.item.hidden').some(entry => entry.options?.key === COMPUTER_USE_ITEM_ID)
  ), [context, slotTick])
  const isNextEdition = useMemo(
    () => nextEdition ?? (includeDesktopItems || detectNextEdition(context, betaBundles)),
    [betaBundles, context, includeDesktopItems, nextEdition, slotTick],
  )
  const desktopItems = useMemo<readonly DesktopBuiltinPluginInput[]>(() => {
    if (!isNextEdition) return []
    const items: DesktopBuiltinPluginInput[] = []
    if (includeDesktopItems || hasNextComputerUseSlot) {
      items.push({
        id: COMPUTER_USE_ITEM_ID,
        title: t('Computer Use（Next）', 'Computer Use (Next)'),
        description: t(
          '让 AI 查看屏幕、操作鼠标和键盘，支持 macOS、Windows 和 Linux。',
          'Let AI view the screen and control mouse and keyboard on macOS, Windows and Linux.',
        ),
        enabled: computerUseRow?.enabled ?? false,
      })
    }
    if (includeDesktopItems) {
      items.push({
        id: ORGANIZE_ITEM_ID,
        title: t('插件整理', 'Plugin Organize'),
        description: organizeDescriptionText,
        enabled: organizeEnabled,
      })
    }
    return items
  }, [computerUseRow?.enabled, hasNextComputerUseSlot, includeDesktopItems, isNextEdition, organizeDescriptionText, organizeEnabled, t])

  const resolveText = useCallback(
    (text: unknown): string => {
      if (typeof text === 'string') return text
      try {
        return context.locale.resolveText(text)
      } catch {
        return ''
      }
    },
    [context, zh],
  )

  const catalog = useMemo(
    () => buildPluginCatalog({
      bundles,
      officialItems,
      desktopItems,
      betaBundleNames: effectiveBetaBundles,
      resolveText,
      desktop: true,
      nextEdition: isNextEdition,
    }),
    [bundles, officialItems, desktopItems, effectiveBetaBundles, resolveText, isNextEdition],
  )

  const [state, setState] = useState<OrganizeState>(() =>
    loadOrganizeState(zh, catalog.seeds, undefined, { nextEdition: isNextEdition }),
  )
  const prevNextEditionRef = useRef(isNextEdition)

  // Sync newly discovered Next preset, Beta, or official built-in plugins into their preset categories without overwriting user edits.
  useEffect(() => {
    const becameNext = !prevNextEditionRef.current && isNextEdition
    prevNextEditionRef.current = isNextEdition
    setState(prev => {
      if (becameNext && !prev.categories.some(category => category.preset === 'desktop')) {
        const loaded = loadOrganizeState(zh, catalog.seeds, undefined, { nextEdition: true })
        if (loaded.categories.some(category => category.preset === 'desktop')) {
          saveOrganizeState(loaded)
          return loaded
        }
      }
      const next = syncPresetCategories(prev, catalog.seeds, { nextEdition: isNextEdition })
      if (next !== prev) saveOrganizeState(next)
      return next
    })
  }, [catalog.seeds, isNextEdition, zh])

  // Keep selected category IDs valid when categories change.
  useEffect(() => {
    const validIds = new Set(state.categories.map(category => category.id))
    setSelectedCategoryIds(prev => {
      const filtered = prev.filter(id => validIds.has(id))
      return filtered.length === prev.length ? prev : filtered
    })
    if (state.categories.length === 0 && adjustMode) {
      setAdjustMode(false)
    }
  }, [adjustMode, state.categories])

  const commitState = useCallback((updater: (prev: OrganizeState) => OrganizeState) => {
    setState(prev => {
      const next = updater(prev)
      if (next !== prev) saveOrganizeState(next)
      return next
    })
  }, [])

  const counts = useMemo(() => {
    let enabled = 0
    for (const entry of catalog.entries) {
      if (entry.enabled) enabled++
    }
    return {
      all: catalog.entries.length,
      enabled,
      disabled: catalog.entries.length - enabled,
    }
  }, [catalog.entries])

  const filteredPlugins = useMemo(
    () => filterPlugins(catalog.entries, filter, query),
    [catalog.entries, filter, query],
  )

  const sidebarGroups = useMemo(
    () => groupSidebarPlugins(filteredPlugins, state),
    [filteredPlugins, state],
  )

  const sidebarGroupLabel = useCallback((key: SidebarPluginGroupKey): string => {
    if (key === 'uncategorized') return t('未分类', 'Uncategorized')
    if (key === 'categorized') return t('已分类', 'Categorized')
    return t('未启用', 'Disabled')
  }, [t])

  const handleToggleEntryEnabled = useCallback(async (entry: OrganizePluginEntry, enabled: boolean) => {
    if (entry.kind === 'item') {
      if (entry.rawId === ORGANIZE_ITEM_ID) {
        onSetOrganizeEnabled?.(enabled)
        return
      }
      if (entry.rawId !== COMPUTER_USE_ITEM_ID || !computerUseRow || pendingToggle.current.has(entry.id)) return
      pendingToggle.current.add(entry.id)
      setBusyIds(prev => (prev.includes(entry.id) ? prev : [...prev, entry.id]))
      try {
        const result = await context.remote.pluginManager.setPluginEnabled(computerUseRow.entryId, enabled)
        if (!result.ok) throw new Error(result.error.message)
        const change = result.value
        if (change.application === 'failed') {
          throw new Error(change.error?.diagnostic ?? t('无法更改插件状态。', 'Could not update plugin state.'))
        }
        setComputerUseRow((prev: PluginInfo | undefined) => (prev ? { ...prev, enabled } : prev))
        setRevision(v => v + 1)
      } catch (failure) {
        setToast(failure instanceof Error ? failure.message : String(failure))
      } finally {
        pendingToggle.current.delete(entry.id)
        setBusyIds(prev => prev.filter(id => id !== entry.id))
      }
      return
    }
    if (pendingToggle.current.has(entry.id)) return
    pendingToggle.current.add(entry.id)
    setBusyIds(prev => (prev.includes(entry.id) ? prev : [...prev, entry.id]))
    try {
      const result = await context.remote.pluginManager.setBundleEnabled(entry.rawId, enabled)
      if (!result.ok) throw new Error(result.error.message)
      const change = result.value
      if (change.application === 'failed' || change.application === 'cancelled') {
        throw new Error(change.error?.diagnostic ?? t('无法更改插件状态。', 'Could not update plugin state.'))
      }
      if (change.application === 'restart-required') {
        setToast(t('已保存，请重启后台服务以应用。', 'Saved. Restart the background service to apply.'))
      }
      setRevision(v => v + 1)
    } catch (failure) {
      setToast(failure instanceof Error ? failure.message : String(failure))
    } finally {
      pendingToggle.current.delete(entry.id)
      setBusyIds(prev => prev.filter(id => id !== entry.id))
    }
  }, [computerUseRow, context, onSetOrganizeEnabled, t])

  const handleAssignPlugin = useCallback((categoryId: string, pluginId: string) => {
    commitState(prev => assignPluginToCategory(prev, categoryId, pluginId).state)
  }, [commitState])

  const handleToggleMembership = useCallback((categoryId: string, pluginId: string) => {
    commitState(prev => togglePluginInCategory(prev, categoryId, pluginId).state)
  }, [commitState])

  const handleRemovePlugin = useCallback((categoryId: string, pluginId: string) => {
    commitState(prev => removePluginFromCategory(prev, categoryId, pluginId).state)
  }, [commitState])

  const handleDeleteCategory = useCallback((category: OrganizeCategory) => {
    commitState(prev => deleteCategory(prev, category.id))
  }, [commitState])

  const handleBatchDeleteCategories = useCallback(() => {
    if (selectedCategoryIds.length === 0) return
    const toRemove = [...selectedCategoryIds]
    commitState(prev => deleteCategories(prev, toRemove))
    setSelectedCategoryIds([])
  }, [commitState, selectedCategoryIds])

  const handleSubmitDialog = useCallback(() => {
    if (!dialog) return
    const trimmed = dialog.value.trim()
    if (!trimmed) return
    if (dialog.mode === 'create') {
      const initial = dialog.initialPluginId ? [dialog.initialPluginId] : []
      commitState(prev => addCategory(prev, trimmed, initial)?.state ?? prev)
    } else if (dialog.categoryId) {
      commitState(prev => renameCategory(prev, dialog.categoryId!, trimmed))
    }
    setDialog(null)
  }, [commitState, dialog])

  const handleOpenEntry = useCallback((entry: OrganizePluginEntry) => {
    if (entry.kind === 'bundle') {
      if (openPackage) {
        openPackage(entry.rawId)
        return
      }
      context.layout?.selectPanel?.('plugins')
      return
    }
    if (!openPackage) {
      context.layout?.selectPanel?.('plugins')
    }
    const openItemCard = (): void => {
      const installedTab = document.querySelector<HTMLButtonElement>('button[role="tab"][id$="-installed"]')
      installedTab?.click()
      requestAnimationFrame(() => {
        const desktopCard = document.querySelector<HTMLButtonElement>(`[data-next-plugin-card="${entry.rawId}"] button.dshNextPluginCardOpen`)
        if (desktopCard) {
          desktopCard.click()
          return
        }
        const officialCard = document.querySelector<HTMLButtonElement>(`[data-plugin-item="${entry.rawId}"] button`)
        officialCard?.click()
      })
    }
    if (openPackage) {
      openItemCard()
    } else {
      requestAnimationFrame(openItemCard)
    }
  }, [context, openPackage])

  const handleReorderCategory = useCallback((sourceCategoryId: string, targetCategoryId: string, position: DropPosition) => {
    commitState(prev => reorderCategories(prev, sourceCategoryId, targetCategoryId, position))
  }, [commitState])

  const handleInsertPlugin = useCallback((categoryId: string, pluginId: string, targetPluginId?: string, position: DropPosition = 'after') => {
    commitState(prev => insertPluginIntoCategory(prev, categoryId, pluginId, targetPluginId, position))
  }, [commitState])

  const handleMovePlugin = useCallback((
    fromCategoryId: string,
    toCategoryId: string,
    pluginId: string,
    targetPluginId?: string,
    position: DropPosition = 'after',
  ) => {
    commitState(prev => movePluginBetweenCategories(prev, fromCategoryId, toCategoryId, pluginId, targetPluginId, position))
  }, [commitState])

  const computerUseAvailable = computerUseRow !== undefined && computerUseRow.readOnlyReason === undefined

  const isEntryToggleable = useCallback((entry: OrganizePluginEntry): boolean => {
    if (entry.kind === 'bundle') {
      return entry.readOnlyReason === undefined && entry.error === undefined
    }
    if (entry.rawId === COMPUTER_USE_ITEM_ID) return computerUseAvailable
    if (entry.rawId === ORGANIZE_ITEM_ID) return typeof onSetOrganizeEnabled === 'function'
    return false
  }, [computerUseAvailable, onSetOrganizeEnabled])

  const handleBatchToggleCategory = useCallback(async (
    category: OrganizeCategory,
    entries: readonly OrganizePluginEntry[],
    targetEnabled: boolean,
  ) => {
    if (pendingBatch.current.has(category.id)) return
    const candidates = entries.filter(entry => isEntryToggleable(entry) && entry.enabled !== targetEnabled)
    if (candidates.length === 0) return
    // Toggle dsh-organize itself last when disabling so it does not unmount before finishing other plugins.
    const ordered = [...candidates].sort((left, right) => {
      const leftSelf = left.rawId === ORGANIZE_ITEM_ID || left.rawId === ORGANIZE_PACKAGE_NAME ? 1 : 0
      const rightSelf = right.rawId === ORGANIZE_ITEM_ID || right.rawId === ORGANIZE_PACKAGE_NAME ? 1 : 0
      return leftSelf - rightSelf
    })
    pendingBatch.current.add(category.id)
    setBatchBusyCategoryIds(prev => (prev.includes(category.id) ? prev : [...prev, category.id]))
    try {
      for (const entry of ordered) {
        await handleToggleEntryEnabled(entry, targetEnabled)
      }
    } finally {
      pendingBatch.current.delete(category.id)
      setBatchBusyCategoryIds(prev => prev.filter(id => id !== category.id))
    }
  }, [handleToggleEntryEnabled, isEntryToggleable])

  // Resizable left sidebar divider.
  const handleSplitterPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    const startX = event.clientX
    const startWidth = sidebarWidth
    const containerWidth = splitRef.current?.getBoundingClientRect().width ?? 0
    const dynamicMax = containerWidth > 0
      ? Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, containerWidth - 360))
      : MAX_SIDEBAR_WIDTH
    let latestWidth = startWidth
    setResizingSidebar(true)
    const prevCursor = document.body.style.cursor
    const prevUserSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const onMove = (moveEvent: PointerEvent): void => {
      latestWidth = clampSidebarWidth(startWidth + (moveEvent.clientX - startX), dynamicMax)
      setSidebarWidth(latestWidth)
    }
    const finish = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      document.body.style.cursor = prevCursor
      document.body.style.userSelect = prevUserSelect
      setResizingSidebar(false)
      writeOrganizeSidebarWidth(latestWidth)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }, [sidebarWidth])

  // Unified pointer-event drag engine (reliable in Electron without HTML5 DnD layout cancellation).
  const startPointerDrag = useCallback((event: ReactPointerEvent, drag: ActiveDrag) => {
    if (event.button !== 0) return
    const startX = event.clientX
    const startY = event.clientY
    let started = false
    let prevCursor = ''
    let prevUserSelect = ''

    const updateDrop = (nextDrop: ActiveDrop | null): void => {
      if (sameDrop(activeDropRef.current, nextDrop)) return
      activeDropRef.current = nextDrop
      setActiveDrop(nextDrop)
    }

    const onMove = (moveEvent: PointerEvent): void => {
      if (!started) {
        if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < POINTER_DRAG_THRESHOLD_PX) return
        started = true
        prevCursor = document.body.style.cursor
        prevUserSelect = document.body.style.userSelect
        document.body.style.cursor = 'grabbing'
        document.body.style.userSelect = 'none'
      }
      setPointerDrag({ drag, clientX: moveEvent.clientX, clientY: moveEvent.clientY })
      const drop = hitTestPointerDrop(drag, moveEvent.clientX, moveEvent.clientY, workspaceBodyRef.current)
      updateDrop(drop)

      // Gentle auto-scroll when dragging near the top or bottom edge of the workspace list.
      const scroller = workspaceBodyRef.current
      if (scroller) {
        const rect = scroller.getBoundingClientRect()
        if (moveEvent.clientX >= rect.left && moveEvent.clientX <= rect.right) {
          if (moveEvent.clientY < rect.top + 36) scroller.scrollTop -= 10
          else if (moveEvent.clientY > rect.bottom - 36) scroller.scrollTop += 10
        }
      }
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKeyDown)
      if (started) {
        document.body.style.cursor = prevCursor
        document.body.style.userSelect = prevUserSelect
        suppressClickRef.current = true
        requestAnimationFrame(() => { suppressClickRef.current = false })
      }
      activeDropRef.current = null
      setPointerDrag(null)
      setActiveDrop(null)
    }

    const onUp = (): void => {
      const drop = activeDropRef.current
      const didStart = started
      cleanup()
      if (!didStart || !drop) return
      if (drag.kind === 'category' && drop.kind === 'category-insert') {
        handleReorderCategory(drag.categoryId, drop.categoryId, drop.position)
        return
      }
      if (drag.kind === 'category-plugin') {
        if (drop.kind === 'item-insert') {
          handleMovePlugin(drag.categoryId, drop.categoryId, drag.pluginId, drop.pluginId, drop.position)
        } else if (drop.kind === 'category-assign') {
          handleMovePlugin(drag.categoryId, drop.categoryId, drag.pluginId)
        }
        return
      }
      if (drag.kind === 'catalog-plugin') {
        if (drop.kind === 'item-insert') {
          handleInsertPlugin(drop.categoryId, drag.pluginId, drop.pluginId, drop.position)
        } else if (drop.kind === 'category-assign') {
          handleAssignPlugin(drop.categoryId, drag.pluginId)
        }
      }
    }

    const onCancel = (): void => {
      cleanup()
    }

    const onKeyDown = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key === 'Escape') cleanup()
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKeyDown)
  }, [handleAssignPlugin, handleInsertPlugin, handleMovePlugin, handleReorderCategory])

  const resolveEntries = useCallback(
    (category: OrganizeCategory): OrganizePluginEntry[] =>
      category.pluginIds
        .map(id => catalog.byId.get(id))
        .filter((entry): entry is OrganizePluginEntry => entry !== undefined),
    [catalog.byId],
  )

  const activeDrag = pointerDrag?.drag ?? null
  const allCategoriesSelected = state.categories.length > 0 && selectedCategoryIds.length === state.categories.length
  const toggleCategorySelected = useCallback((categoryId: string) => {
    setSelectedCategoryIds(prev => (
      prev.includes(categoryId) ? prev.filter(id => id !== categoryId) : [...prev, categoryId]
    ))
  }, [])

  const splitStyle = useMemo<CSSProperties>(
    () => ({ '--dsh-org-sidebar-width': `${sidebarWidth}px` } as CSSProperties),
    [sidebarWidth],
  )

  return (
    <div className="dshOrgRoot" data-dsh-organize-panel data-adjust-mode={adjustMode ? 'true' : undefined}>
      <div className="dshOrgSplit" ref={splitRef} style={splitStyle}>
        {/* Left VS Code-inspired plugin column */}
        <aside className="dshOrgSidebar" aria-label={t('插件列表', 'Plugin list')}>
          <div className="dshOrgSidebarHead">
            <div className="dshOrgSidebarTitleRow">
              <h3 className="dshOrgSidebarTitle">{t('插件列表', 'Plugins')}</h3>
              <span className="dshOrgCount">
                {t(`共 ${counts.all} 个`, `${counts.all} total`)}
              </span>
            </div>
            <Input
              type="search"
              icon={<IconSearchOutlineRegular size={14} />}
              placeholder={t('搜索插件名称或包名…', 'Search plugins…')}
              aria-label={t('搜索插件', 'Search plugins')}
              value={query}
              onChange={event => { setQuery(event.target.value) }}
            />
            <SegmentedControl<OrganizeFilter>
              id={filterId}
              className="dshOrgFilterControl"
              label={t('按状态筛选插件', 'Filter plugins by status')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: t(`全部 ${counts.all}`, `All ${counts.all}`) },
                { value: 'enabled', label: t(`已启用 ${counts.enabled}`, `On ${counts.enabled}`) },
                { value: 'disabled', label: t(`已停用 ${counts.disabled}`, `Off ${counts.disabled}`) },
              ]}
            />
          </div>

          <ul className="dshOrgPluginList" data-dsh-organize-source-list>
            {loading && catalog.entries.length === 0 ? (
              <li className="dshOrgEmpty">{t('正在加载插件…', 'Loading plugins…')}</li>
            ) : sidebarGroups.length === 0 ? (
              <li className="dshOrgEmpty">{t('没有匹配的插件', 'No matching plugins')}</li>
            ) : (
              sidebarGroups.map(group => (
                <Fragment key={group.key}>
                  <li
                    className="dshOrgPluginGroupLabel"
                    role="presentation"
                    data-organize-sidebar-group={group.key}
                  >
                    <span>{sidebarGroupLabel(group.key)}</span>
                    <span className="dshOrgPluginGroupCount">{group.entries.length}</span>
                  </li>
                  {group.entries.map(entry => (
                    <SidebarPluginRow
                      key={entry.id}
                      entry={entry}
                      categories={state.categories}
                      memberCategoryIds={categoryIdsForPlugin(state, entry.id)}
                      dragging={activeDrag?.kind === 'catalog-plugin' && activeDrag.pluginId === entry.id}
                      renderItemArtwork={renderItemArtwork}
                      t={t}
                      onPointerDown={event => {
                        if ((event.target as HTMLElement | null)?.closest('button, [role="menu"]')) return
                        startPointerDrag(event, { kind: 'catalog-plugin', pluginId: entry.id, label: entry.title })
                      }}
                      onToggleCategory={categoryId => { handleToggleMembership(categoryId, entry.id) }}
                      onCreateCategoryWithPlugin={() => {
                        setDialog({ mode: 'create', initialPluginId: entry.id, value: '' })
                      }}
                      onOpen={() => { handleOpenEntry(entry) }}
                    />
                  ))}
                </Fragment>
              ))
            )}
          </ul>
        </aside>

        {/* Draggable width splitter */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('调整插件列表宽度', 'Resize plugin list')}
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-valuenow={sidebarWidth}
          tabIndex={0}
          className="dshOrgSplitter"
          data-resizing={resizingSidebar ? 'true' : undefined}
          onPointerDown={handleSplitterPointerDown}
          onDoubleClick={() => {
            setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)
            writeOrganizeSidebarWidth(DEFAULT_SIDEBAR_WIDTH)
          }}
          onKeyDown={event => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault()
              const next = clampSidebarWidth(sidebarWidth - 16)
              setSidebarWidth(next)
              writeOrganizeSidebarWidth(next)
            } else if (event.key === 'ArrowRight') {
              event.preventDefault()
              const next = clampSidebarWidth(sidebarWidth + 16)
              setSidebarWidth(next)
              writeOrganizeSidebarWidth(next)
            } else if (event.key === 'Home') {
              event.preventDefault()
              setSidebarWidth(DEFAULT_SIDEBAR_WIDTH)
              writeOrganizeSidebarWidth(DEFAULT_SIDEBAR_WIDTH)
            }
          }}
        />

        {/* Right custom categories workspace */}
        <section className="dshOrgWorkspace" aria-label={t('自定义分类', 'Custom categories')}>
          <div className="dshOrgWorkspaceHead">
            <div className="dshOrgWorkspaceTitleGroup">
              <h3 className="dshOrgWorkspaceTitle">{t('我的分类', 'My Categories')}</h3>
              <span className="dshOrgCount">
                {adjustMode && selectedCategoryIds.length > 0
                  ? t(`已选 ${selectedCategoryIds.length} / ${state.categories.length} 个类别`, `${selectedCategoryIds.length} of ${state.categories.length} selected`)
                  : t(`${state.categories.length} 个类别`, `${state.categories.length} groups`)}
              </span>
            </div>

            <div className="dshOrgWorkspaceActions">
              {adjustMode ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<IconPlusOutlineRegular size={13} />}
                    onClick={() => { setDialog({ mode: 'create', value: '' }) }}
                  >
                    {t('新建类别', 'New category')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={state.categories.length === 0}
                    onClick={() => {
                      setSelectedCategoryIds(allCategoriesSelected ? [] : state.categories.map(category => category.id))
                    }}
                  >
                    {allCategoriesSelected ? t('取消全选', 'Deselect all') : t('全选', 'Select all')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="dshOrgDangerBtn"
                    icon={<IconTrashOutlineRegular size={13} />}
                    disabled={selectedCategoryIds.length === 0}
                    onClick={handleBatchDeleteCategories}
                  >
                    {selectedCategoryIds.length > 0
                      ? t(`删除所选 (${selectedCategoryIds.length})`, `Delete (${selectedCategoryIds.length})`)
                      : t('删除所选', 'Delete selected')}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setAdjustMode(false)
                      setSelectedCategoryIds([])
                    }}
                  >
                    {t('完成', 'Done')}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={state.categories.length === 0}
                    onClick={() => {
                      setSelectedCategoryIds([])
                      setAdjustMode(true)
                    }}
                  >
                    {t('多选', 'Select')}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<IconPlusOutlineRegular size={13} />}
                    onClick={() => { setDialog({ mode: 'create', value: '' }) }}
                  >
                    {t('新建类别', 'New category')}
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="dshOrgWorkspaceBody" ref={workspaceBodyRef} data-dsh-organize-workspace>
            {adjustMode ? (
              <div className="dshOrgAdjustHint" role="status">
                {t(
                  '多选调整模式：勾选分类可批量删除；按住拖动分类可调整顺序，按住拖动插件可排序或直接移入其他分类。',
                  'Select & arrange mode: check categories to batch delete; drag categories to reorder, or drag plugins to reorder and move across categories.',
                )}
              </div>
            ) : null}

            <div className="dshOrgListSections">
              {state.categories.length === 0 ? (
                <p className="dshOrgEmpty">
                  {t('暂无分类，点击右上角“新建类别”开始整理插件。', 'No categories yet. Click "New category" to start organizing.')}
                </p>
              ) : (
                state.categories.map(category => {
                  const items = resolveEntries(category)
                  const collapsed = category.collapsed === true
                  const selected = selectedCategoryIds.includes(category.id)
                  const draggingCategory = activeDrag?.kind === 'category' && activeDrag.categoryId === category.id
                  const reorderDrop = activeDrop?.kind === 'category-insert' && activeDrop.categoryId === category.id
                    ? activeDrop.position
                    : undefined
                  const assignDropReady = activeDrag?.kind === 'catalog-plugin'
                    || (activeDrag?.kind === 'category-plugin' && activeDrag.categoryId !== category.id)
                  const assignDropActive = activeDrop?.kind === 'category-assign' && activeDrop.categoryId === category.id
                  const toggleableItems = items.filter(isEntryToggleable)
                  const anyToggleableEnabled = toggleableItems.some(entry => entry.enabled)
                  const batchBusy = batchBusyCategoryIds.includes(category.id)
                    || toggleableItems.some(entry => busyIds.includes(entry.id))
                  return (
                    <section
                      key={category.id}
                      className="dshOrgListSection"
                      data-category-id={category.id}
                      data-selected={adjustMode && selected ? 'true' : undefined}
                      data-dragging={draggingCategory ? 'true' : undefined}
                      data-drop-ready={assignDropReady ? 'true' : undefined}
                      data-drop-active={assignDropActive ? 'true' : undefined}
                      data-reorder-drop={reorderDrop}
                    >
                      <div
                        className="dshOrgListSectionHead"
                        data-draggable-head={adjustMode ? 'true' : undefined}
                        onPointerDown={event => {
                          if (!adjustMode) return
                          if ((event.target as HTMLElement | null)?.closest('input, button, [role="switch"], [role="menu"], .dshOrgCategoryActions')) return
                          startPointerDrag(event, { kind: 'category', categoryId: category.id, label: category.name })
                        }}
                      >
                        {adjustMode ? (
                          <input
                            type="checkbox"
                            className="dshOrgSelectCheckbox"
                            checked={selected}
                            aria-label={t(`选择分类 ${category.name}`, `Select category ${category.name}`)}
                            onChange={() => { toggleCategorySelected(category.id) }}
                            onClick={event => { event.stopPropagation() }}
                          />
                        ) : null}
                        {adjustMode ? (
                          <span
                            className="dshOrgDragGrip dshOrgSectionGrip"
                            aria-hidden="true"
                            title={t('按住拖动调整分类顺序', 'Drag to reorder category')}
                          >
                            <DragGripIcon size={12} />
                          </span>
                        ) : null}
                        <div
                          role="button"
                          tabIndex={0}
                          className="dshOrgSectionToggle"
                          aria-expanded={!collapsed}
                          onClick={() => {
                            if (suppressClickRef.current) return
                            commitState(prev => toggleCategoryCollapsed(prev, category.id))
                          }}
                          onKeyDown={event => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              commitState(prev => toggleCategoryCollapsed(prev, category.id))
                            }
                          }}
                        >
                          {collapsed
                            ? <IconChevronRightOutlineRegular size={14} aria-hidden="true" />
                            : <IconChevronDownOutlineRegular size={14} aria-hidden="true" />}
                          {collapsed
                            ? <IconFolderCloseRegular size={15} aria-hidden="true" />
                            : <IconFolderOpenOutlineRegular size={15} aria-hidden="true" />}
                          <span className="dshOrgSectionName">{category.name}</span>
                          <Tag>{items.length}</Tag>
                        </div>
                        <span className="dshOrgCategoryActions">
                          {toggleableItems.length > 0 ? (
                            <Tooltip
                              label={batchBusy
                                ? t('正在更新分类插件状态…', 'Updating category plugins…')
                                : anyToggleableEnabled
                                  ? t('一键停用此分类下全部插件', 'Disable all plugins in this category')
                                  : t('一键启用此分类下全部插件', 'Enable all plugins in this category')}
                              side="top"
                              delayMs={350}
                              portal
                            >
                              <span
                                className="dshOrgCategorySwitch"
                                onClick={event => { event.stopPropagation() }}
                              >
                                <Switch
                                  label={anyToggleableEnabled
                                    ? t(`停用「${category.name}」中的全部插件`, `Disable all plugins in ${category.name}`)
                                    : t(`启用「${category.name}」中的全部插件`, `Enable all plugins in ${category.name}`)}
                                  checked={anyToggleableEnabled}
                                  disabled={batchBusy}
                                  onChange={nextEnabled => {
                                    void handleBatchToggleCategory(category, items, nextEnabled)
                                  }}
                                />
                              </span>
                            </Tooltip>
                          ) : null}
                          <CategoryActionsMenu
                            category={category}
                            t={t}
                            onRename={() => {
                              setDialog({ mode: 'rename', categoryId: category.id, value: category.name })
                            }}
                            onDelete={() => { handleDeleteCategory(category) }}
                          />
                        </span>
                      </div>
                      {collapsed ? null : (
                        <div className="dshOrgSectionItems">
                          <CategoryPluginItems
                            category={category}
                            entries={items}
                            busyIds={busyIds}
                            computerUseAvailable={computerUseAvailable}
                            adjustMode={adjustMode}
                            activeDrag={activeDrag}
                            activeDrop={activeDrop}
                            renderItemArtwork={renderItemArtwork}
                            t={t}
                            onItemPointerDown={(event, entry) => {
                              if (!adjustMode) return
                              if ((event.target as HTMLElement | null)?.closest('button, [role="switch"], .dshOrgItemActions')) return
                              startPointerDrag(event, {
                                kind: 'category-plugin',
                                categoryId: category.id,
                                pluginId: entry.id,
                                label: entry.title,
                              })
                            }}
                            onOpen={entry => {
                              if (suppressClickRef.current) return
                              handleOpenEntry(entry)
                            }}
                            onToggleEnabled={handleToggleEntryEnabled}
                            onRemove={pluginId => { handleRemovePlugin(category.id, pluginId) }}
                          />
                        </div>
                      )}
                    </section>
                  )
                })
              )}
            </div>
          </div>
        </section>
      </div>

      {pointerDrag ? (
        <div
          className="dshOrgDragGhost"
          aria-hidden="true"
          style={{
            left: `${pointerDrag.clientX + 14}px`,
            top: `${pointerDrag.clientY + 12}px`,
          }}
        >
          <DragGripIcon size={12} />
          <span className="dshOrgDragGhostLabel">{pointerDrag.drag.label}</span>
          <span className="dshOrgDragGhostHint">
            {pointerDrag.drag.kind === 'category'
              ? t('调整顺序', 'Reorder')
              : pointerDrag.drag.kind === 'category-plugin'
                ? t('排序 / 移入分类', 'Reorder / Move')
                : t('拖入分类', 'Add to group')}
          </span>
        </div>
      ) : null}

      {dialog ? (
        <Modal
          open
          onClose={() => { setDialog(null) }}
          title={dialog.mode === 'create' ? t('新建类别', 'New category') : t('重命名类别', 'Rename category')}
          closeLabel={t('关闭', 'Close')}
          description={dialog.mode === 'create'
            ? t('输入类别名称，之后可将左侧任意插件拖入或通过下拉菜单归类。', 'Enter a category name. You can drag plugins here or assign them via the menu.')
            : undefined}
          footer={(
            <>
              <Button variant="outline" onClick={() => { setDialog(null) }}>{t('取消', 'Cancel')}</Button>
              <Button variant="primary" disabled={!dialog.value.trim()} onClick={handleSubmitDialog}>
                {dialog.mode === 'create' ? t('创建', 'Create') : t('保存', 'Save')}
              </Button>
            </>
          )}
        >
          <form
            className="dshOrgModalForm"
            onSubmit={event => {
              event.preventDefault()
              handleSubmitDialog()
            }}
          >
            <Input
              data-modal-autofocus
              placeholder={t('例如：常用工具、开发调试、效率插件…', 'e.g. Favorites, Dev Tools, Workflow…')}
              aria-label={t('类别名称', 'Category name')}
              value={dialog.value}
              onChange={event => {
                const value = event.target.value
                setDialog(prev => (prev ? { ...prev, value } : null))
              }}
            />
          </form>
        </Modal>
      ) : null}

      {toast ? <Toast text={toast} onDone={() => { setToast('') }} /> : null}
    </div>
  )
}

function PluginEntryTags({ entry, t }: {
  readonly entry: OrganizePluginEntry
  readonly t: Translate
}): ReactNode {
  return (
    <>
      {entry.experimental ? <Tag className="dshOrgBadge" tone="info">{t('实验性', 'Experimental')}</Tag> : null}
      {entry.beta && !entry.experimental ? <Tag className="dshOrgBadge">Beta</Tag> : null}
      {entry.desktopBuiltin ? <Tag className="dshOrgBadge">{t('next 预设', 'Next Preset')}</Tag> : null}
      {entry.builtin ? <Tag className="dshOrgBadge">{t('配置', 'Config')}</Tag> : null}
      {entry.statusIssue === 'not-running'
        ? <Tag className="dshOrgBadge" tone="danger">{t('未运行', 'Not running')}</Tag>
        : entry.statusIssue === 'problem'
          ? <Tag className="dshOrgBadge" tone="danger">{t('异常', 'Problem')}</Tag>
          : null}
    </>
  )
}

function SidebarPluginRow({
  entry,
  categories,
  memberCategoryIds,
  dragging,
  renderItemArtwork,
  t,
  onPointerDown,
  onToggleCategory,
  onCreateCategoryWithPlugin,
  onOpen,
}: {
  readonly entry: OrganizePluginEntry
  readonly categories: readonly OrganizeCategory[]
  readonly memberCategoryIds: readonly string[]
  readonly dragging: boolean
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
  readonly t: Translate
  readonly onPointerDown: (event: ReactPointerEvent<HTMLLIElement>) => void
  readonly onToggleCategory: (categoryId: string) => void
  readonly onCreateCategoryWithPlugin: () => void
  readonly onOpen: () => void
}): ReactNode {
  const [menuOpen, setMenuOpen] = useState(false)
  const items = useMemo<MenuEntry[]>(() => {
    const entries: MenuEntry[] = [
      { type: 'label', id: 'assign-label', text: t('归类至类别（可多选）', 'Assign to categories') },
    ]
    if (categories.length === 0) {
      entries.push({ id: '__empty__', label: t('暂无类别', 'No categories yet'), disabled: true })
    } else {
      for (const category of categories) {
        const lockedMember = isCategoryItemsLocked(category) && memberCategoryIds.includes(category.id)
        entries.push({
          id: `cat:${category.id}`,
          label: category.name,
          icon: <IconFolderCloseRegular size={14} />,
          ...(lockedMember ? { disabled: true } : {}),
        })
      }
    }
    return entries
  }, [categories, memberCategoryIds, t])

  const footer = useMemo<MenuEntry[]>(() => [
    { id: '__create__', label: t('新建类别并归类…', 'New category & assign…'), icon: <IconPlusOutlineRegular size={14} /> },
    { id: '__open__', label: t('查看插件详情', 'Open plugin details'), icon: <IconChevronRightOutlineRegular size={14} /> },
  ], [t])

  const selectedIds = useMemo(
    () => memberCategoryIds.map(id => `cat:${id}`),
    [memberCategoryIds],
  )

  return (
    <li
      className="dshOrgPluginRow"
      data-organize-plugin={entry.id}
      data-enabled={entry.enabled ? 'true' : 'false'}
      data-dragging={dragging ? 'true' : undefined}
      onPointerDown={onPointerDown}
    >
      <span className="dshOrgDragGrip" aria-hidden="true">
        <DragGripIcon size={12} />
      </span>
      <span className="dshOrgRowIcon" aria-hidden="true">
        <PluginEntryArtwork entry={entry} size={22} renderItemArtwork={renderItemArtwork} />
      </span>
      <div className="dshOrgRowMain">
        <div className="dshOrgRowTitleLine">
          <StateDot state={entry.enabled ? 'done' : 'idle'} size={6} />
          <span className="dshOrgRowTitle" title={entry.title}>{entry.title}</span>
          <PluginEntryTags entry={entry} t={t} />
        </div>
        <div className="dshOrgRowMeta">
          <span className="dshOrgRowMetaText" title={entry.rawId}>
            {entry.rawId}
          </span>
        </div>
      </div>
      <Menu
        open={menuOpen}
        onClose={() => { setMenuOpen(false) }}
        align="end"
        portal
        dense
        selection="check"
        selectedIds={selectedIds}
        items={items}
        footer={footer}
        onSelect={id => {
          if (id.startsWith('cat:')) {
            onToggleCategory(id.slice(4))
            return
          }
          setMenuOpen(false)
          if (id === '__create__') onCreateCategoryWithPlugin()
          if (id === '__open__') onOpen()
        }}
        anchor={(
          <Tooltip label={t('归类至类别', 'Assign to category')} side="top" delayMs={400} portal>
            <Button
              variant="ghost"
              size="sm"
              className="dshOrgRowMenuBtn"
              aria-label={t(`归类 ${entry.title}`, `Categorize ${entry.title}`)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={event => {
                event.stopPropagation()
                setMenuOpen(value => !value)
              }}
            >
              <IconChevronDownOutlineRegular size={13} aria-hidden="true" />
            </Button>
          </Tooltip>
        )}
      />
    </li>
  )
}

function CategoryActionsMenu({
  category,
  t,
  onRename,
  onDelete,
}: {
  readonly category: OrganizeCategory
  readonly t: Translate
  readonly onRename: () => void
  readonly onDelete: () => void
}): ReactNode {
  const [open, setOpen] = useState(false)
  const items = useMemo<MenuEntry[]>(() => [
    { id: 'rename', label: t('重命名', 'Rename'), icon: <IconEditOutlineRegular size={14} /> },
    { id: 'delete', label: t('删除类别', 'Delete category'), icon: <IconTrashOutlineRegular size={14} />, danger: true },
  ], [t])

  return (
    <Menu
      open={open}
      onClose={() => { setOpen(false) }}
      align="end"
      portal
      dense
      items={items}
      onSelect={id => {
        setOpen(false)
        if (id === 'rename') onRename()
        if (id === 'delete') onDelete()
      }}
      anchor={(
        <Button
          variant="ghost"
          size="sm"
          className="dshOrgRowMenuBtn"
          aria-label={t(`整理类别 ${category.name}`, `Organize category ${category.name}`)}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={event => {
            event.stopPropagation()
            setOpen(value => !value)
          }}
        >
          <IconEllipsisOutlineRegular size={14} aria-hidden="true" />
        </Button>
      )}
    />
  )
}

function CategoryPluginItems({
  category,
  entries,
  busyIds,
  computerUseAvailable,
  adjustMode,
  activeDrag,
  activeDrop,
  renderItemArtwork,
  t,
  onItemPointerDown,
  onOpen,
  onToggleEnabled,
  onRemove,
}: {
  readonly category: OrganizeCategory
  readonly entries: readonly OrganizePluginEntry[]
  readonly busyIds: readonly string[]
  readonly computerUseAvailable: boolean
  readonly adjustMode: boolean
  readonly activeDrag: ActiveDrag | null
  readonly activeDrop: ActiveDrop | null
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
  readonly t: Translate
  readonly onItemPointerDown: (event: ReactPointerEvent<HTMLLIElement>, entry: OrganizePluginEntry) => void
  readonly onOpen: (entry: OrganizePluginEntry) => void
  readonly onToggleEnabled: (entry: OrganizePluginEntry, enabled: boolean) => void
  readonly onRemove: (pluginId: string) => void
}): ReactNode {
  const locked = isCategoryItemsLocked(category)
  if (entries.length === 0) {
    return (
      <p className="dshOrgEmpty">
        {t(`将左侧插件拖动到「${category.name}」中，或通过左侧下拉菜单归类。`, `Drag plugins here into "${category.name}" or assign them from the left menu.`)}
      </p>
    )
  }
  return (
    <ul className="dshOrgCategoryList">
      {entries.map(entry => {
        const busy = busyIds.includes(entry.id)
        const showSwitch = entry.kind === 'bundle'
          || entry.rawId === COMPUTER_USE_ITEM_ID
          || entry.rawId === ORGANIZE_ITEM_ID
        const switchLocked = busy
          || (entry.kind === 'bundle' && (entry.readOnlyReason !== undefined || entry.error !== undefined))
          || (entry.rawId === COMPUTER_USE_ITEM_ID && !computerUseAvailable)
        const dragging = activeDrag?.kind === 'category-plugin'
          && activeDrag.categoryId === category.id
          && activeDrag.pluginId === entry.id
        const reorderDrop = activeDrop?.kind === 'item-insert'
          && activeDrop.categoryId === category.id
          && activeDrop.pluginId === entry.id
          ? activeDrop.position
          : undefined
        return (
          <li
            key={entry.id}
            className="dshOrgCategoryItem"
            data-category-plugin={entry.id}
            data-category-parent-id={category.id}
            data-draggable-item={adjustMode ? 'true' : undefined}
            data-enabled={entry.enabled ? 'true' : 'false'}
            data-dragging={dragging ? 'true' : undefined}
            data-reorder-drop={reorderDrop}
            onPointerDown={event => { onItemPointerDown(event, entry) }}
          >
            {adjustMode ? (
              <span
                className="dshOrgDragGrip dshOrgItemGrip"
                aria-hidden="true"
                title={t('按住拖动排序或移至其他分类', 'Drag to reorder or move to another category')}
              >
                <DragGripIcon size={12} />
              </span>
            ) : null}
            <div
              role="button"
              tabIndex={0}
              className="dshOrgItemOpenBtn"
              onClick={() => {
                if (adjustMode) return
                onOpen(entry)
              }}
              onKeyDown={event => {
                if (adjustMode) return
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onOpen(entry)
                }
              }}
            >
              <span className="dshOrgRowIcon" aria-hidden="true">
                <PluginEntryArtwork entry={entry} size={22} renderItemArtwork={renderItemArtwork} />
              </span>
              <div className="dshOrgItemCopy">
                <div className="dshOrgItemTitleRow">
                  <StateDot state={entry.enabled ? 'done' : 'idle'} size={6} />
                  <span className="dshOrgItemTitle">{entry.title}</span>
                  <PluginEntryTags entry={entry} t={t} />
                </div>
                {entry.description ? <span className="dshOrgItemDesc">{entry.description}</span> : null}
              </div>
            </div>
            <div className="dshOrgItemActions">
              {showSwitch ? (
                <Switch
                  label={t(`启用 ${entry.title}`, `Enable ${entry.title}`)}
                  checked={entry.enabled}
                  disabled={switchLocked}
                  onChange={enabled => { onToggleEnabled(entry, enabled) }}
                />
              ) : null}
              {locked ? null : (
                <Tooltip label={t('从此类别移出', 'Remove from category')} side="top" delayMs={350} portal>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="dshOrgRowMenuBtn"
                    aria-label={t(`从 ${category.name} 移除 ${entry.title}`, `Remove ${entry.title} from ${category.name}`)}
                    onClick={() => { onRemove(entry.id) }}
                  >
                    <IconCloseOutlineRegular size={13} aria-hidden="true" />
                  </Button>
                </Tooltip>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
