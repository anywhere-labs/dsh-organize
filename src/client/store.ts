/** Pure state, catalog projection, and localStorage persistence for the pure-frontend dsh-organize plugin. */
import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'

/** Profile template and internal bundles omitted from the official Plugins page. */
const HIDDEN_BUNDLES = new Set([
  '@deepseek-ai/dsh-base',
  '@deepseek-ai/dsh-web-app',
  '@deepseek-ai/dsh-desktop-host',
  '@deepseek-ai/dsh-headless',
  '@deepseek-ai/dsh-sdk-app',
  '@deepseek-ai/dsh-sdk-preset',
  '@deepseek-ai/dsh-acp-app',
  '@deepseek-ai/dsh-sdk-minimal',
  '@deepseek-ai/dsh-experimental-tool-worktree',
  '@deepseek-ai/dsh-cua-mcp',
  '@deepseek-ai/dsh-client-ui-environment',
  '@deepseek-ai/dsh-client-ui-exec-host',
])

const DESKTOP_ONLY_BUNDLES = new Set(['@deepseek-ai/dsh-office-frame-forwarding-bundle'])

/** Official bundles marked with the Experimental ("实验性") badge in DSH's PluginManagerPage. */
const EXPERIMENTAL_BUNDLE_PREFIX = '@deepseek-ai/dsh-experimental-'
export const EXPERIMENTAL_BUNDLES: ReadonlySet<string> = new Set([
  '@deepseek-ai/dsh-cua-bundle',
  '@deepseek-ai/dsh-cua-mcp',
  '@deepseek-ai/dsh-timeline',
  '@deepseek-ai/dsh-experimental-terminal-bundle',
  '@deepseek-ai/dsh-experimental-voice-input-bundle',
  '@deepseek-ai/dsh-read-aloud-bundle',
  '@deepseek-ai/dsh-experimental-auto-review',
  '@deepseek-ai/dsh-experimental-inspector-profile',
  '@deepseek-ai/dsh-experimental-forge-bundle',
  '@deepseek-ai/dsh-experimental-tool-worktree',
  '@deepseek-ai/dsh-experimental-cot-translation-bundle',
  '@deepseek-ai/dsh-experimental-session-search',
  '@deepseek-ai/dsh-experimental-session-titles-bundle',
  '@deepseek-ai/dsh-experimental-badge-skill-bundle',
  '@deepseek-ai/dsh-experimental-ralph-bundle',
  '@deepseek-ai/dsh-experimental-plugin-market-bundle',
  '@deepseek-ai/dsh-experimental-liveshare',
  '@deepseek-ai/dsh-session-auto-resume',
  '@deepseek-ai/dsh-deepseek-chat-import',
  '@deepseek-ai/dsh-client-ui-connectors',
  '@deepseek-ai/dsh-client-ui-environment',
  '@deepseek-ai/dsh-client-ui-exec-host',
  '@deepseek-ai/dsh-office-frame-forwarding-bundle',
])

export const ORGANIZE_PACKAGE_NAME = '@agents-anywhere/dsh-organize'
export const ORGANIZE_ITEM_ID = 'dsh-organize'
export const ORGANIZE_TAB_ID = 'dsh-organize'
export const ORGANIZE_PANEL_ID = 'dsh-organize'
export const COMPUTER_USE_ITEM_ID = 'desktop-next-computer-use'
export const REMOTE_CONTROL_BUNDLE = '@agents-anywhere/dsh-bridge-next'

export const ORGANIZE_ENABLED_STORAGE_KEY = 'dsh-organize:enabled:v1'
export const ORGANIZE_PLACEMENT_STORAGE_KEY = 'dsh-organize:placement:v1'
export const ORGANIZE_STATE_STORAGE_KEY = 'dsh-organize:state:v1'
export const ORGANIZE_SIDEBAR_WIDTH_STORAGE_KEY = 'dsh-organize:sidebar-width:v1'

export const DEFAULT_SIDEBAR_WIDTH = 280
export const MIN_SIDEBAR_WIDTH = 220
export const MAX_SIDEBAR_WIDTH = 520

export const DESKTOP_CATEGORY_ID = 'preset-desktop'
export const NEXT_PRESET_CATEGORY_ID = DESKTOP_CATEGORY_ID
export const BETA_CATEGORY_ID = 'preset-beta'
export const OFFICIAL_BUILTIN_CATEGORY_ID = 'preset-official-builtin'
export const ORGANIZE_DRAG_MIME = 'application/x-dsh-organize-plugin'
export const ORGANIZE_CATEGORY_DRAG_MIME = 'application/x-dsh-organize-category'
export const ORGANIZE_CATEGORY_ITEM_DRAG_MIME = 'application/x-dsh-organize-category-item'

export type DropPosition = 'before' | 'after'

/** Market bundles live in the dedicated market selector above the plugin list and are omitted from general categorization. */
const MARKET_BUNDLES = new Set(['dsh-community-market', 'dshmarket'])

export type OrganizeFilter = 'all' | 'enabled' | 'disabled'
export type PresetCategoryKind = 'desktop' | 'beta' | 'official'

export interface OrganizeCategory {
  readonly id: string
  readonly name: string
  readonly preset?: PresetCategoryKind
  readonly pluginIds: readonly string[]
  readonly collapsed?: boolean
}

export interface OrganizeState {
  readonly version: 1
  readonly categories: readonly OrganizeCategory[]
  /** Plugin IDs explicitly removed from a preset category so automatic seeding does not re-add them. */
  readonly dismissedPresetPlugins: Readonly<Record<string, readonly string[]>>
}

export interface BuiltinSlotItem {
  readonly id: string
  readonly label: string
  readonly description?: string
}

export interface DesktopBuiltinPluginInput {
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly enabled: boolean
}

export interface OrganizePluginEntry {
  /** Stable unique ID across built-in slot items (`item:<id>`) and bundles (`bundle:<name>`). */
  readonly id: string
  readonly kind: 'item' | 'bundle'
  readonly rawId: string
  readonly title: string
  readonly description?: string
  readonly icon?: string
  readonly enabled: boolean
  readonly builtin: boolean
  readonly desktopBuiltin: boolean
  readonly beta: boolean
  readonly experimental: boolean
  readonly statusIssue?: 'problem' | 'not-running'
  readonly readOnlyReason?: BundleInfo['readOnlyReason']
  readonly error?: BundleInfo['error']
}

export interface PresetSeeds {
  readonly desktopIds: readonly string[]
  readonly betaIds: readonly string[]
  readonly officialIds: readonly string[]
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function defaultStorage(): StorageLike | undefined {
  try {
    return typeof localStorage === 'object' && localStorage !== null ? localStorage : undefined
  } catch {
    return undefined
  }
}

export function itemPluginId(itemId: string): string {
  return `item:${itemId}`
}

export function bundlePluginId(packageName: string): string {
  return `bundle:${packageName}`
}

export function presetCategoryName(kind: PresetCategoryKind, zh: boolean): string {
  if (kind === 'desktop') return zh ? 'next 预设' : 'Next Presets'
  if (kind === 'beta') return zh ? 'Beta 插件' : 'Beta Plugins'
  return zh ? '内置插件配置' : 'Built-in Configuration'
}

const LEGACY_NEXT_PRESET_NAMES = new Set([
  '内置插件',
  'Desktop Built-in',
  '桌面预设',
  'Desktop Presets',
])

export interface OrganizeStateOptions {
  /** Only Next edition includes the "next 预设" preset category. Defaults to false. */
  readonly nextEdition?: boolean
}

export interface OrganizePlacement {
  readonly sidebar: boolean
  readonly conversation: boolean
}

export const DEFAULT_ORGANIZE_PLACEMENT: OrganizePlacement = {
  sidebar: false,
  conversation: false,
}

export function readOrganizeEnabled(storage: StorageLike | undefined = defaultStorage()): boolean {
  if (!storage) return true
  try {
    const raw = storage.getItem(ORGANIZE_ENABLED_STORAGE_KEY)
    if (raw === '0' || raw === 'false') return false
    if (raw === '1' || raw === 'true') return true
    return true
  } catch {
    return true
  }
}

export function writeOrganizeEnabled(enabled: boolean, storage: StorageLike | undefined = defaultStorage()): void {
  if (!storage) return
  try {
    storage.setItem(ORGANIZE_ENABLED_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}

export function readOrganizePlacement(storage: StorageLike | undefined = defaultStorage()): OrganizePlacement {
  if (!storage) return DEFAULT_ORGANIZE_PLACEMENT
  try {
    const raw = storage.getItem(ORGANIZE_PLACEMENT_STORAGE_KEY)
    if (!raw) return DEFAULT_ORGANIZE_PLACEMENT
    const parsed = JSON.parse(raw) as Record<string, unknown> | null
    if (!parsed || typeof parsed !== 'object') return DEFAULT_ORGANIZE_PLACEMENT
    return {
      sidebar: parsed.sidebar === true,
      conversation: parsed.conversation === true,
    }
  } catch {
    return DEFAULT_ORGANIZE_PLACEMENT
  }
}

export function writeOrganizePlacement(
  placement: OrganizePlacement,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(ORGANIZE_PLACEMENT_STORAGE_KEY, JSON.stringify(placement))
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}

export function clampSidebarWidth(width: number, maxWidth = MAX_SIDEBAR_WIDTH): number {
  const upper = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, Math.round(maxWidth)))
  if (!Number.isFinite(width)) return DEFAULT_SIDEBAR_WIDTH
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(upper, Math.round(width)))
}

export function readOrganizeSidebarWidth(storage: StorageLike | undefined = defaultStorage()): number {
  if (!storage) return DEFAULT_SIDEBAR_WIDTH
  try {
    const raw = storage.getItem(ORGANIZE_SIDEBAR_WIDTH_STORAGE_KEY)
    if (!raw) return DEFAULT_SIDEBAR_WIDTH
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? clampSidebarWidth(parsed) : DEFAULT_SIDEBAR_WIDTH
  } catch {
    return DEFAULT_SIDEBAR_WIDTH
  }
}

export function writeOrganizeSidebarWidth(
  width: number,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(ORGANIZE_SIDEBAR_WIDTH_STORAGE_KEY, String(clampSidebarWidth(width)))
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}

function uniqueIds(ids: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const id of ids) {
    if (typeof id === 'string' && id.length > 0 && !seen.has(id)) {
      seen.add(id)
      result.push(id)
    }
  }
  return result
}

export function createDefaultOrganizeState(
  zh: boolean,
  seeds: PresetSeeds,
  options: OrganizeStateOptions = {},
): OrganizeState {
  const categories: OrganizeCategory[] = []
  if (options.nextEdition === true) {
    categories.push({
      id: DESKTOP_CATEGORY_ID,
      name: presetCategoryName('desktop', zh),
      preset: 'desktop',
      pluginIds: uniqueIds(seeds.desktopIds),
    })
  }
  categories.push(
    {
      id: BETA_CATEGORY_ID,
      name: presetCategoryName('beta', zh),
      preset: 'beta',
      pluginIds: uniqueIds(seeds.betaIds),
    },
    {
      id: OFFICIAL_BUILTIN_CATEGORY_ID,
      name: presetCategoryName('official', zh),
      preset: 'official',
      pluginIds: uniqueIds(seeds.officialIds),
    },
  )
  return {
    version: 1,
    categories,
    dismissedPresetPlugins: {},
  }
}

function seedForPreset(kind: PresetCategoryKind, seeds: PresetSeeds): readonly string[] {
  if (kind === 'desktop') return seeds.desktopIds
  if (kind === 'beta') return seeds.betaIds
  return seeds.officialIds
}

/**
 * Merge newly discovered Next preset, Beta, or official built-in plugins into their preset categories
 * unless dismissed. On non-Next editions, removes any persisted desktop/Next preset category.
 */
export function syncPresetCategories(
  state: OrganizeState,
  seeds: PresetSeeds,
  options: OrganizeStateOptions = {},
): OrganizeState {
  const includeNextPreset = options.nextEdition === true
  let changed = false
  const removedIds = new Set<string>()
  const categories: OrganizeCategory[] = []

  for (const category of state.categories) {
    if (!includeNextPreset && category.preset === 'desktop') {
      changed = true
      removedIds.add(category.id)
      continue
    }
    if (!category.preset) {
      categories.push(category)
      continue
    }
    const seed = seedForPreset(category.preset, seeds)
    const dismissed = new Set(state.dismissedPresetPlugins[category.id] ?? [])
    const existing = new Set(category.pluginIds)
    const additions = seed.filter(id => !existing.has(id) && !dismissed.has(id))
    if (additions.length === 0) {
      categories.push(category)
      continue
    }
    changed = true
    categories.push({ ...category, pluginIds: [...category.pluginIds, ...additions] })
  }

  if (!changed) return state
  if (removedIds.size === 0) return { ...state, categories }
  const dismissedPresetPlugins: Record<string, readonly string[]> = {}
  for (const [key, value] of Object.entries(state.dismissedPresetPlugins)) {
    if (!removedIds.has(key)) dismissedPresetPlugins[key] = value
  }
  return { ...state, categories, dismissedPresetPlugins }
}

function parsePersistedState(raw: string, zh: boolean): OrganizeState | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (!parsed || typeof parsed !== 'object') return undefined
  const record = parsed as Record<string, unknown>
  if (!Array.isArray(record.categories)) return undefined
  const seenIds = new Set<string>()
  const categories: OrganizeCategory[] = []
  for (const item of record.categories) {
    if (!item || typeof item !== 'object') continue
    const cat = item as Record<string, unknown>
    if (typeof cat.id !== 'string' || !cat.id.trim() || seenIds.has(cat.id)) continue
    if (typeof cat.name !== 'string' || !cat.name.trim()) continue
    seenIds.add(cat.id)
    const preset: PresetCategoryKind | undefined = cat.preset === 'desktop' || cat.preset === 'beta' || cat.preset === 'official'
      ? cat.preset
      : undefined
    const rawName = cat.name.trim()
    const name = preset === 'desktop' && LEGACY_NEXT_PRESET_NAMES.has(rawName)
      ? presetCategoryName('desktop', zh)
      : rawName
    const pluginIds = Array.isArray(cat.pluginIds)
      ? uniqueIds(cat.pluginIds.filter((id): id is string => typeof id === 'string'))
      : []
    categories.push({
      id: cat.id,
      name,
      ...(preset ? { preset } : {}),
      pluginIds,
      ...(cat.collapsed === true ? { collapsed: true } : {}),
    })
  }
  const dismissedPresetPlugins: Record<string, readonly string[]> = {}
  if (record.dismissedPresetPlugins && typeof record.dismissedPresetPlugins === 'object') {
    for (const [key, value] of Object.entries(record.dismissedPresetPlugins as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        dismissedPresetPlugins[key] = uniqueIds(value.filter((id): id is string => typeof id === 'string'))
      }
    }
  }
  return { version: 1, categories, dismissedPresetPlugins }
}

export function loadOrganizeState(
  zh: boolean,
  seeds: PresetSeeds,
  storage: StorageLike | undefined = defaultStorage(),
  options: OrganizeStateOptions = {},
): OrganizeState {
  if (!storage) return createDefaultOrganizeState(zh, seeds, options)
  try {
    const raw = storage.getItem(ORGANIZE_STATE_STORAGE_KEY)
    if (!raw) return createDefaultOrganizeState(zh, seeds, options)
    const parsed = parsePersistedState(raw, zh)
    if (!parsed) return createDefaultOrganizeState(zh, seeds, options)
    return syncPresetCategories(parsed, seeds, options)
  } catch {
    return createDefaultOrganizeState(zh, seeds, options)
  }
}

export function saveOrganizeState(
  state: OrganizeState,
  storage: StorageLike | undefined = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(ORGANIZE_STATE_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}

export function addCategory(
  state: OrganizeState,
  name: string,
  initialPluginIds: readonly string[] = [],
  idGenerator: () => string = () => `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
): { state: OrganizeState; category: OrganizeCategory } | undefined {
  const trimmed = name.trim()
  if (!trimmed) return undefined
  let id = idGenerator()
  while (state.categories.some(cat => cat.id === id)) {
    id = `${id}-${Math.random().toString(36).slice(2, 5)}`
  }
  const category: OrganizeCategory = {
    id,
    name: trimmed,
    pluginIds: uniqueIds(initialPluginIds),
  }
  return {
    state: { ...state, categories: [...state.categories, category] },
    category,
  }
}

export function renameCategory(state: OrganizeState, categoryId: string, name: string): OrganizeState {
  const trimmed = name.trim()
  if (!trimmed) return state
  let changed = false
  const categories = state.categories.map(category => {
    if (category.id !== categoryId || category.name === trimmed) return category
    changed = true
    return { ...category, name: trimmed }
  })
  return changed ? { ...state, categories } : state
}

export function deleteCategory(state: OrganizeState, categoryId: string): OrganizeState {
  return deleteCategories(state, [categoryId])
}

export function deleteCategories(state: OrganizeState, categoryIds: readonly string[]): OrganizeState {
  if (categoryIds.length === 0) return state
  const removeSet = new Set(categoryIds)
  const categories = state.categories.filter(category => !removeSet.has(category.id))
  if (categories.length === state.categories.length) return state
  const restDismissed: Record<string, readonly string[]> = {}
  for (const [key, value] of Object.entries(state.dismissedPresetPlugins)) {
    if (!removeSet.has(key)) restDismissed[key] = value
  }
  return { ...state, categories, dismissedPresetPlugins: restDismissed }
}

export function toggleCategoryCollapsed(state: OrganizeState, categoryId: string): OrganizeState {
  let changed = false
  const categories = state.categories.map(category => {
    if (category.id !== categoryId) return category
    changed = true
    return { ...category, collapsed: !category.collapsed }
  })
  return changed ? { ...state, categories } : state
}

export function reorderCategories(
  state: OrganizeState,
  sourceCategoryId: string,
  targetCategoryId: string,
  position: DropPosition,
): OrganizeState {
  if (sourceCategoryId === targetCategoryId) return state
  const sourceIndex = state.categories.findIndex(category => category.id === sourceCategoryId)
  const targetIndex = state.categories.findIndex(category => category.id === targetCategoryId)
  if (sourceIndex === -1 || targetIndex === -1) return state
  const next = [...state.categories]
  const [moved] = next.splice(sourceIndex, 1)
  if (!moved) return state
  const adjustedTarget = next.findIndex(category => category.id === targetCategoryId)
  const insertAt = position === 'before' ? adjustedTarget : adjustedTarget + 1
  next.splice(insertAt, 0, moved)
  if (next.every((category, index) => category.id === state.categories[index]?.id)) return state
  return { ...state, categories: next }
}

export function reorderPluginInCategory(
  state: OrganizeState,
  categoryId: string,
  sourcePluginId: string,
  targetPluginId: string,
  position: DropPosition,
): OrganizeState {
  if (sourcePluginId === targetPluginId) return state
  let changed = false
  const categories = state.categories.map(category => {
    if (category.id !== categoryId) return category
    const sourceIndex = category.pluginIds.indexOf(sourcePluginId)
    const targetIndex = category.pluginIds.indexOf(targetPluginId)
    if (sourceIndex === -1 || targetIndex === -1) return category
    const nextIds = [...category.pluginIds]
    nextIds.splice(sourceIndex, 1)
    const adjustedTarget = nextIds.indexOf(targetPluginId)
    const insertAt = position === 'before' ? adjustedTarget : adjustedTarget + 1
    nextIds.splice(insertAt, 0, sourcePluginId)
    if (nextIds.every((id, index) => id === category.pluginIds[index])) return category
    changed = true
    return { ...category, pluginIds: nextIds }
  })
  return changed ? { ...state, categories } : state
}

export function insertPluginIntoCategory(
  state: OrganizeState,
  categoryId: string,
  pluginId: string,
  targetPluginId?: string,
  position: DropPosition = 'after',
): OrganizeState {
  const category = state.categories.find(item => item.id === categoryId)
  if (!category) return state
  if (category.pluginIds.includes(pluginId)) {
    return targetPluginId
      ? reorderPluginInCategory(state, categoryId, pluginId, targetPluginId, position)
      : state
  }
  const categories = state.categories.map(item => {
    if (item.id !== categoryId) return item
    const nextIds = [...item.pluginIds]
    const targetIndex = targetPluginId ? nextIds.indexOf(targetPluginId) : -1
    if (targetIndex === -1) {
      nextIds.push(pluginId)
    } else {
      nextIds.splice(position === 'before' ? targetIndex : targetIndex + 1, 0, pluginId)
    }
    return { ...item, pluginIds: nextIds }
  })
  const dismissed = state.dismissedPresetPlugins[categoryId]
  const nextDismissed = dismissed && dismissed.includes(pluginId)
    ? {
      ...state.dismissedPresetPlugins,
      [categoryId]: dismissed.filter(id => id !== pluginId),
    }
    : state.dismissedPresetPlugins
  return { ...state, categories, dismissedPresetPlugins: nextDismissed }
}

/** Plugins inside the official built-in configuration preset cannot be removed individually, though the category itself can be deleted. */
export function isCategoryItemsLocked(category: Pick<OrganizeCategory, 'preset'>): boolean {
  return category.preset === 'official'
}

export function movePluginBetweenCategories(
  state: OrganizeState,
  fromCategoryId: string,
  toCategoryId: string,
  pluginId: string,
  targetPluginId?: string,
  position: DropPosition = 'after',
): OrganizeState {
  if (fromCategoryId === toCategoryId) {
    return targetPluginId
      ? reorderPluginInCategory(state, toCategoryId, pluginId, targetPluginId, position)
      : state
  }
  const sourceCategory = state.categories.find(category => category.id === fromCategoryId)
  if (sourceCategory && isCategoryItemsLocked(sourceCategory)) {
    return insertPluginIntoCategory(state, toCategoryId, pluginId, targetPluginId, position)
  }
  const removed = removePluginFromCategory(state, fromCategoryId, pluginId).state
  return insertPluginIntoCategory(removed, toCategoryId, pluginId, targetPluginId, position)
}

/** Add a plugin to a category (idempotent per category; allowed across multiple categories for duplicate grouping). */
export function assignPluginToCategory(
  state: OrganizeState,
  categoryId: string,
  pluginId: string,
): { state: OrganizeState; added: boolean } {
  let added = false
  const categories = state.categories.map(category => {
    if (category.id !== categoryId) return category
    if (category.pluginIds.includes(pluginId)) return category
    added = true
    return { ...category, pluginIds: [...category.pluginIds, pluginId] }
  })
  if (!added) return { state, added: false }
  const dismissed = state.dismissedPresetPlugins[categoryId]
  const nextDismissed = dismissed && dismissed.includes(pluginId)
    ? {
      ...state.dismissedPresetPlugins,
      [categoryId]: dismissed.filter(id => id !== pluginId),
    }
    : state.dismissedPresetPlugins
  return {
    state: { ...state, categories, dismissedPresetPlugins: nextDismissed },
    added: true,
  }
}

export function removePluginFromCategory(
  state: OrganizeState,
  categoryId: string,
  pluginId: string,
): { state: OrganizeState; removed: boolean } {
  let removed = false
  let isPreset = false
  const categories = state.categories.map(category => {
    if (category.id !== categoryId) return category
    if (isCategoryItemsLocked(category)) return category
    if (!category.pluginIds.includes(pluginId)) return category
    removed = true
    isPreset = category.preset !== undefined
    return { ...category, pluginIds: category.pluginIds.filter(id => id !== pluginId) }
  })
  if (!removed) return { state, removed: false }
  const nextDismissed = isPreset
    ? {
      ...state.dismissedPresetPlugins,
      [categoryId]: uniqueIds([...(state.dismissedPresetPlugins[categoryId] ?? []), pluginId]),
    }
    : state.dismissedPresetPlugins
  return {
    state: { ...state, categories, dismissedPresetPlugins: nextDismissed },
    removed: true,
  }
}

export function togglePluginInCategory(
  state: OrganizeState,
  categoryId: string,
  pluginId: string,
): { state: OrganizeState; member: boolean } {
  const category = state.categories.find(item => item.id === categoryId)
  if (!category) return { state, member: false }
  if (category.pluginIds.includes(pluginId)) {
    if (isCategoryItemsLocked(category)) return { state, member: true }
    return { state: removePluginFromCategory(state, categoryId, pluginId).state, member: false }
  }
  return { state: assignPluginToCategory(state, categoryId, pluginId).state, member: true }
}

export function categoryIdsForPlugin(state: OrganizeState, pluginId: string): string[] {
  return state.categories.filter(cat => cat.pluginIds.includes(pluginId)).map(cat => cat.id)
}

export function filterPlugins(
  plugins: readonly OrganizePluginEntry[],
  filter: OrganizeFilter,
  query: string,
): OrganizePluginEntry[] {
  const normalized = query.trim().toLowerCase()
  return plugins.filter(entry => {
    if (filter === 'enabled' && !entry.enabled) return false
    if (filter === 'disabled' && entry.enabled) return false
    if (!normalized) return true
    return entry.title.toLowerCase().includes(normalized)
      || entry.rawId.toLowerCase().includes(normalized)
      || (entry.description?.toLowerCase().includes(normalized) ?? false)
  })
}

export type SidebarPluginGroupKey = 'uncategorized' | 'categorized' | 'disabled'

export interface SidebarPluginGroup {
  readonly key: SidebarPluginGroupKey
  readonly entries: readonly OrganizePluginEntry[]
}

function categorizedPluginIdSet(state: OrganizeState): Set<string> {
  const ids = new Set<string>()
  for (const category of state.categories) {
    for (const id of category.pluginIds) ids.add(id)
  }
  return ids
}

/**
 * Order left-sidebar plugins as:
 * 1. Enabled & uncategorized ("未分类")
 * 2. Enabled & categorized ("已分类")
 * 3. Disabled ("未启用", uncategorized before categorized)
 */
export function sortSidebarPlugins(
  plugins: readonly OrganizePluginEntry[],
  state: OrganizeState,
): OrganizePluginEntry[] {
  const categorizedIds = categorizedPluginIdSet(state)
  const rank = (entry: OrganizePluginEntry): number => {
    const categorized = categorizedIds.has(entry.id)
    if (entry.enabled) return categorized ? 1 : 0
    return categorized ? 3 : 2
  }
  return [...plugins].sort((left, right) => rank(left) - rank(right))
}

/** Partition left-sidebar plugins into non-empty groups in strict order: uncategorized -> categorized -> disabled. */
export function groupSidebarPlugins(
  plugins: readonly OrganizePluginEntry[],
  state: OrganizeState,
): SidebarPluginGroup[] {
  const categorizedIds = categorizedPluginIdSet(state)
  const ordered = sortSidebarPlugins(plugins, state)
  const uncategorized: OrganizePluginEntry[] = []
  const categorized: OrganizePluginEntry[] = []
  const disabled: OrganizePluginEntry[] = []
  for (const entry of ordered) {
    if (!entry.enabled) {
      disabled.push(entry)
    } else if (categorizedIds.has(entry.id)) {
      categorized.push(entry)
    } else {
      uncategorized.push(entry)
    }
  }
  const groups: SidebarPluginGroup[] = []
  if (uncategorized.length > 0) groups.push({ key: 'uncategorized', entries: uncategorized })
  if (categorized.length > 0) groups.push({ key: 'categorized', entries: categorized })
  if (disabled.length > 0) groups.push({ key: 'disabled', entries: disabled })
  return groups
}

export interface BuildCatalogInput {
  readonly bundles: readonly BundleInfo[]
  readonly officialItems: readonly BuiltinSlotItem[]
  readonly desktopItems?: readonly DesktopBuiltinPluginInput[]
  readonly betaBundleNames: readonly string[]
  readonly resolveText: (text: unknown) => string
  readonly desktop?: boolean
  /** Only Next edition tags Next built-in items/bundles and seeds the "next 预设" category. Defaults to false. */
  readonly nextEdition?: boolean
}

export interface BuiltCatalog {
  readonly entries: readonly OrganizePluginEntry[]
  readonly byId: ReadonlyMap<string, OrganizePluginEntry>
  readonly seeds: PresetSeeds
}

function bundleStatusIssue(pkg: BundleInfo): 'problem' | 'not-running' | undefined {
  const rows = pkg.rows as readonly { readonly entryId?: string; readonly phase?: string }[]
  if (pkg.enabled && pkg.error !== undefined && rows.every(row => row.entryId === undefined)) {
    return 'not-running'
  }
  if (pkg.error !== undefined || (pkg.enabled && rows.some(row => row.phase === 'failed'))) {
    return 'problem'
  }
  return undefined
}

/**
 * Project Next preset plugins (when running on Next edition), Beta plugins, official built-in
 * configuration items, and remaining installed/official bundles into a unified, lightweight catalog.
 */
export function buildPluginCatalog({
  bundles,
  officialItems,
  desktopItems = [],
  betaBundleNames,
  resolveText,
  desktop = true,
  nextEdition = false,
}: BuildCatalogInput): BuiltCatalog {
  const betaSet = new Set(betaBundleNames)
  const entries: OrganizePluginEntry[] = []
  const desktopIds: string[] = []
  const betaIds: string[] = []
  const officialIds: string[] = []
  const seen = new Set<string>()

  const pushNextPresetBundle = (pkg: BundleInfo): void => {
    const id = bundlePluginId(pkg.name)
    if (seen.has(id)) return
    seen.add(id)
    desktopIds.push(id)
    const resolvedTitle = pkg.meta?.title === undefined
      ? pkg.name
      : resolveText(pkg.meta.title) || pkg.name
    const resolvedDescription = pkg.meta?.description === undefined
      ? (pkg.description || undefined)
      : (resolveText(pkg.meta.description) || pkg.description || undefined)
    const statusIssue = bundleStatusIssue(pkg)
    entries.push({
      id,
      kind: 'bundle',
      rawId: pkg.name,
      title: resolvedTitle,
      ...(resolvedDescription ? { description: resolvedDescription } : {}),
      ...(pkg.meta?.icon ? { icon: pkg.meta.icon } : {}),
      enabled: pkg.enabled,
      builtin: false,
      desktopBuiltin: true,
      beta: false,
      experimental: false,
      ...(statusIssue ? { statusIssue } : {}),
      ...(pkg.readOnlyReason !== undefined ? { readOnlyReason: pkg.readOnlyReason } : {}),
      ...(pkg.error !== undefined ? { error: pkg.error } : {}),
    })
  }

  // 1. Next preset built-in bundles & feature items — only tagged & seeded on Next edition.
  const remoteBundle = nextEdition ? bundles.find(pkg => pkg.name === REMOTE_CONTROL_BUNDLE) : undefined
  const organizeBundle = nextEdition ? bundles.find(pkg => pkg.name === ORGANIZE_PACKAGE_NAME) : undefined
  if (remoteBundle) pushNextPresetBundle(remoteBundle)

  // 2. Next preset feature items (Computer Use (Next), legacy embedded dsh-organize) — only included on Next edition.
  if (nextEdition) {
    for (const item of desktopItems) {
      if (!item.id) continue
      if (organizeBundle && item.id === ORGANIZE_ITEM_ID) continue
      const id = itemPluginId(item.id)
      if (seen.has(id)) continue
      seen.add(id)
      desktopIds.push(id)
      entries.push({
        id,
        kind: 'item',
        rawId: item.id,
        title: item.title,
        ...(item.description ? { description: item.description } : {}),
        enabled: item.enabled,
        builtin: false,
        desktopBuiltin: true,
        beta: false,
        experimental: false,
      })
    }
    if (organizeBundle) pushNextPresetBundle(organizeBundle)
  }

  // 3. Official built-in configuration items (`plugins.item`: subagent, web-search, agent-loop, shell).
  for (const item of officialItems) {
    if (!item.id) continue
    const id = itemPluginId(item.id)
    if (seen.has(id)) continue
    seen.add(id)
    officialIds.push(id)
    entries.push({
      id,
      kind: 'item',
      rawId: item.id,
      title: item.label || item.id,
      ...(item.description ? { description: item.description } : {}),
      enabled: true,
      builtin: true,
      desktopBuiltin: false,
      beta: false,
      experimental: false,
    })
  }

  // 4. Beta group bundles & all other visible bundles.
  const visibleBundles = bundles.filter(pkg => {
    if ((HIDDEN_BUNDLES.has(pkg.name) && !betaSet.has(pkg.name)) || MARKET_BUNDLES.has(pkg.name)) return false
    if (nextEdition && (pkg.name === REMOTE_CONTROL_BUNDLE || pkg.name === ORGANIZE_PACKAGE_NAME)) return false
    if (!desktop && DESKTOP_ONLY_BUNDLES.has(pkg.name)) return false
    const anyRowRunning = pkg.rows.some((row: unknown) => (row as { readonly enabled?: boolean }).enabled === true)
    const listedByDefault = pkg.listedByDefault !== false || pkg.enabled || pkg.installed || anyRowRunning || betaSet.has(pkg.name)
    const eligible = pkg.installed || pkg.official || pkg.error !== undefined || betaSet.has(pkg.name)
    return listedByDefault && eligible
  })

  const betaOrder = new Map(betaBundleNames.map((name, index) => [name, index]))
  const sortedBundles = [...visibleBundles].sort((left, right) => {
    const leftBeta = betaOrder.get(left.name)
    const rightBeta = betaOrder.get(right.name)
    if (leftBeta !== undefined && rightBeta !== undefined) return leftBeta - rightBeta
    if (leftBeta !== undefined) return -1
    if (rightBeta !== undefined) return 1
    if (left.enabled !== right.enabled) return left.enabled ? -1 : 1
    return left.name.localeCompare(right.name)
  })

  for (const pkg of sortedBundles) {
    const id = bundlePluginId(pkg.name)
    if (seen.has(id)) continue
    seen.add(id)
    const isBeta = betaSet.has(pkg.name)
    if (isBeta) betaIds.push(id)
    const isExperimental = EXPERIMENTAL_BUNDLES.has(pkg.name) || pkg.name.startsWith(EXPERIMENTAL_BUNDLE_PREFIX)
    const resolvedTitle = pkg.meta?.title === undefined ? pkg.name : resolveText(pkg.meta.title) || pkg.name
    const resolvedDescription = pkg.meta?.description === undefined
      ? (pkg.description || undefined)
      : (resolveText(pkg.meta.description) || pkg.description || undefined)
    const statusIssue = bundleStatusIssue(pkg)
    entries.push({
      id,
      kind: 'bundle',
      rawId: pkg.name,
      title: resolvedTitle,
      ...(resolvedDescription ? { description: resolvedDescription } : {}),
      ...(pkg.meta?.icon ? { icon: pkg.meta.icon } : {}),
      enabled: pkg.enabled,
      builtin: false,
      desktopBuiltin: false,
      beta: isBeta,
      experimental: isExperimental,
      ...(statusIssue ? { statusIssue } : {}),
      ...(pkg.readOnlyReason !== undefined ? { readOnlyReason: pkg.readOnlyReason } : {}),
      ...(pkg.error !== undefined ? { error: pkg.error } : {}),
    })
  }

  const byId = new Map(entries.map(entry => [entry.id, entry]))
  return {
    entries,
    byId,
    seeds: { desktopIds, betaIds, officialIds },
  }
}
