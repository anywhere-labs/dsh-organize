import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => new Proxy({}, {
  get: (_, name) => String(name),
}))

import { listBundlesCompat, type OrganizeClientContext } from '../src/client/context.ts'
import {
  addCategory,
  assignPluginToCategory,
  BETA_CATEGORY_ID,
  buildPluginCatalog,
  bundlePluginId,
  categoryIdsForPlugin,
  clampSidebarWidth,
  COMPUTER_USE_ITEM_ID,
  createDefaultOrganizeState,
  DEFAULT_SIDEBAR_WIDTH,
  deleteCategories,
  deleteCategory,
  DESKTOP_CATEGORY_ID,
  filterPlugins,
  groupSidebarPlugins,
  insertPluginIntoCategory,
  itemPluginId,
  loadOrganizeState,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  movePluginBetweenCategories,
  NEXT_PRESET_CATEGORY_ID,
  OFFICIAL_BUILTIN_CATEGORY_ID,
  ORGANIZE_ITEM_ID,
  ORGANIZE_PACKAGE_NAME,
  ORGANIZE_PANEL_ID,
  ORGANIZE_STATE_STORAGE_KEY,
  ORGANIZE_TAB_ID,
  presetCategoryName,
  readOrganizeEnabled,
  readOrganizePlacement,
  readOrganizeSidebarWidth,
  REMOTE_CONTROL_BUNDLE,
  removePluginFromCategory,
  renameCategory,
  reorderCategories,
  reorderPluginInCategory,
  saveOrganizeState,
  sortSidebarPlugins,
  syncPresetCategories,
  toggleCategoryCollapsed,
  togglePluginInCategory,
  writeOrganizeEnabled,
  writeOrganizePlacement,
  writeOrganizeSidebarWidth,
  type StorageLike,
} from '../src/client/store.ts'
import { getOrganizeRuntime, registerOrganizePlugin } from '../src/client/desktop.tsx'
import { detectNextEdition } from '../src/client/OrganizePanel.tsx'
import { apply as applyStandalone } from '../src/client/index.ts'

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>()
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
  }
}

function makeBundle(overrides: Partial<BundleInfo> & { name: string }): BundleInfo {
  return {
    official: false,
    availability: 'installation',
    installed: true,
    optional: false,
    removable: false,
    enabled: false,
    rows: [],
    ...overrides,
  } as BundleInfo
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('dsh-organize store and catalog', () => {
  it('omits the next 预设 category on standard DSH and treats remote control as an ordinary bundle', () => {
    const bundles: BundleInfo[] = [
      makeBundle({ name: REMOTE_CONTROL_BUNDLE, enabled: true, meta: { title: '远程控制' } }),
      makeBundle({ name: ORGANIZE_PACKAGE_NAME, enabled: true, meta: { title: '插件整理' } }),
      makeBundle({ name: 'dsh-community-market', enabled: true }),
      makeBundle({ name: 'community-weather', enabled: true, meta: { title: '天气插件' } }),
    ]
    const catalog = buildPluginCatalog({
      bundles,
      officialItems: [
        { id: 'subagent', label: '子智能体' },
        { id: 'shell', label: '终端' },
      ],
      desktopItems: [
        { id: COMPUTER_USE_ITEM_ID, title: 'Computer Use（Next）', enabled: false },
        { id: ORGANIZE_ITEM_ID, title: 'dsh-organize', enabled: true },
      ],
      betaBundleNames: [],
      resolveText: text => String(text),
    })

    // Non-Next edition does not seed desktopIds or tag Remote Control / Organize as desktopBuiltin.
    expect(catalog.seeds.desktopIds).toEqual([])
    const remoteEntry = catalog.byId.get(bundlePluginId(REMOTE_CONTROL_BUNDLE))
    expect(remoteEntry).toBeDefined()
    expect(remoteEntry?.desktopBuiltin).toBe(false)
    const organizeEntry = catalog.byId.get(bundlePluginId(ORGANIZE_PACKAGE_NAME))
    expect(organizeEntry).toBeDefined()
    expect(organizeEntry?.desktopBuiltin).toBe(false)
    expect(catalog.byId.has(itemPluginId(COMPUTER_USE_ITEM_ID))).toBe(false)
    expect(catalog.byId.has(itemPluginId(ORGANIZE_ITEM_ID))).toBe(false)

    const state = createDefaultOrganizeState(true, catalog.seeds)
    expect(state.categories.map(c => [c.id, c.name])).toEqual([
      [BETA_CATEGORY_ID, 'Beta 插件'],
      [OFFICIAL_BUILTIN_CATEGORY_ID, '内置插件配置'],
    ])
  })

  it('seeds next 预设, Beta plugins, and official built-in configurations on Next edition', () => {
    const bundles: BundleInfo[] = [
      makeBundle({ name: REMOTE_CONTROL_BUNDLE, enabled: true, meta: { title: '远程控制' } }),
      makeBundle({ name: 'dsh-community-market', enabled: true }),
      makeBundle({ name: 'dshmarket', enabled: false }),
      makeBundle({ name: '@deepseek-ai/dsh-experimental-subagent-oar', enabled: true, meta: { title: 'OAR 子智能体' } }),
      makeBundle({ name: '@deepseek-ai/dsh-im-bundle', enabled: false, listedByDefault: false, meta: { title: 'IM 即时通讯' } }),
      makeBundle({ name: '@deepseek-ai/dsh-client-ui-sidechat', enabled: false, listedByDefault: false, meta: { title: '侧栏对话' } }),
      makeBundle({ name: 'community-weather', enabled: true, meta: { title: '天气插件' } }),
    ]
    const catalog = buildPluginCatalog({
      bundles,
      officialItems: [
        { id: 'subagent', label: '子智能体' },
        { id: 'web-search', label: '网页搜索与获取' },
        { id: 'agent-loop', label: 'Agent 循环' },
        { id: 'shell', label: '终端' },
      ],
      desktopItems: [
        { id: COMPUTER_USE_ITEM_ID, title: 'Computer Use（Next）', enabled: false },
        { id: ORGANIZE_ITEM_ID, title: 'dsh-organize', enabled: true },
      ],
      betaBundleNames: [
        '@deepseek-ai/dsh-experimental-subagent-oar',
        '@deepseek-ai/dsh-im-bundle',
        '@deepseek-ai/dsh-client-ui-sidechat',
      ],
      resolveText: text => String(text),
      nextEdition: true,
    })

    // Market bundles are excluded; all other Next preset, official, beta, and community plugins are present.
    expect(catalog.byId.has(bundlePluginId('dsh-community-market'))).toBe(false)
    expect(catalog.byId.has(bundlePluginId('dshmarket'))).toBe(false)
    expect(catalog.byId.has(bundlePluginId('community-weather'))).toBe(true)
    expect(catalog.byId.get(bundlePluginId(REMOTE_CONTROL_BUNDLE))?.desktopBuiltin).toBe(true)

    const state = createDefaultOrganizeState(true, catalog.seeds, { nextEdition: true })
    expect(state.categories.map(c => [c.id, c.name])).toEqual([
      [NEXT_PRESET_CATEGORY_ID, 'next 预设'],
      [BETA_CATEGORY_ID, 'Beta 插件'],
      [OFFICIAL_BUILTIN_CATEGORY_ID, '内置插件配置'],
    ])
    expect(presetCategoryName('desktop', false)).toBe('Next Presets')
    expect(state.categories[0]!.pluginIds).toEqual([
      bundlePluginId(REMOTE_CONTROL_BUNDLE),
      itemPluginId(COMPUTER_USE_ITEM_ID),
      itemPluginId(ORGANIZE_ITEM_ID),
    ])
    expect(state.categories[1]!.pluginIds).toEqual([
      bundlePluginId('@deepseek-ai/dsh-experimental-subagent-oar'),
      bundlePluginId('@deepseek-ai/dsh-im-bundle'),
      bundlePluginId('@deepseek-ai/dsh-client-ui-sidechat'),
    ])
    expect(state.categories[2]!.pluginIds).toEqual([
      itemPluginId('subagent'),
      itemPluginId('web-search'),
      itemPluginId('agent-loop'),
      itemPluginId('shell'),
    ])

    // When loaded as a bundled standalone package on Next edition, @agents-anywhere/dsh-organize itself
    // is tagged and seeded into next 预设 in place of the legacy item:dsh-organize entry.
    const standaloneCatalog = buildPluginCatalog({
      bundles: [
        ...bundles,
        makeBundle({ name: ORGANIZE_PACKAGE_NAME, enabled: true, meta: { title: '插件整理' } }),
      ],
      officialItems: [{ id: 'shell', label: '终端' }],
      desktopItems: [
        { id: COMPUTER_USE_ITEM_ID, title: 'Computer Use（Next）', enabled: false },
        { id: ORGANIZE_ITEM_ID, title: 'dsh-organize', enabled: true },
      ],
      betaBundleNames: [],
      resolveText: text => String(text),
      nextEdition: true,
    })
    expect(standaloneCatalog.seeds.desktopIds).toEqual([
      bundlePluginId(REMOTE_CONTROL_BUNDLE),
      itemPluginId(COMPUTER_USE_ITEM_ID),
      bundlePluginId(ORGANIZE_PACKAGE_NAME),
    ])
    expect(standaloneCatalog.byId.get(bundlePluginId(ORGANIZE_PACKAGE_NAME))?.desktopBuiltin).toBe(true)
    expect(standaloneCatalog.byId.has(itemPluginId(ORGANIZE_ITEM_ID))).toBe(false)
  })

  it('supports custom categories, duplicate grouping across categories, collapse, rename and delete', () => {
    const seeds = {
      desktopIds: [itemPluginId(ORGANIZE_ITEM_ID)],
      betaIds: [bundlePluginId('@deepseek-ai/dsh-im-bundle')],
      officialIds: [itemPluginId('shell')],
    }
    let state = createDefaultOrganizeState(true, seeds)

    const created = addCategory(state, '常用工具', [], () => 'cat-favorites')!
    state = created.state
    expect(state.categories.map(c => c.name)).toContain('常用工具')

    // Assign a Beta plugin also into custom category -> duplicate grouping supported.
    const imId = bundlePluginId('@deepseek-ai/dsh-im-bundle')
    const assigned = assignPluginToCategory(state, 'cat-favorites', imId)
    expect(assigned.added).toBe(true)
    state = assigned.state
    expect(categoryIdsForPlugin(state, imId)).toEqual([BETA_CATEGORY_ID, 'cat-favorites'])

    // Assigning again into the same category is idempotent.
    const duplicate = assignPluginToCategory(state, 'cat-favorites', imId)
    expect(duplicate.added).toBe(false)

    // Toggle removes when present and re-adds when absent.
    const toggledOff = togglePluginInCategory(state, 'cat-favorites', imId)
    expect(toggledOff.member).toBe(false)
    expect(categoryIdsForPlugin(toggledOff.state, imId)).toEqual([BETA_CATEGORY_ID])

    const toggledOn = togglePluginInCategory(toggledOff.state, 'cat-favorites', imId)
    expect(toggledOn.member).toBe(true)
    state = toggledOn.state

    // Rename, collapse, and delete.
    state = renameCategory(state, 'cat-favorites', '效率合集')
    expect(state.categories.find(c => c.id === 'cat-favorites')?.name).toBe('效率合集')
    state = toggleCategoryCollapsed(state, 'cat-favorites')
    expect(state.categories.find(c => c.id === 'cat-favorites')?.collapsed).toBe(true)
    state = deleteCategory(state, 'cat-favorites')
    expect(state.categories.some(c => c.id === 'cat-favorites')).toBe(false)
  })

  it('migrates legacy desktop preset titles to next 预设 on Next edition and removes them on standard DSH', () => {
    const storage = createMemoryStorage()
    storage.setItem(ORGANIZE_STATE_STORAGE_KEY, JSON.stringify({
      version: 1,
      layout: 'cards',
      categories: [
        { id: DESKTOP_CATEGORY_ID, name: '内置插件', preset: 'desktop', pluginIds: [itemPluginId(ORGANIZE_ITEM_ID)] },
        { id: OFFICIAL_BUILTIN_CATEGORY_ID, name: '内置插件配置', preset: 'official', pluginIds: [itemPluginId('shell')] },
      ],
      dismissedPresetPlugins: { [DESKTOP_CATEGORY_ID]: [bundlePluginId(REMOTE_CONTROL_BUNDLE)] },
    }))
    const loadedNext = loadOrganizeState(true, {
      desktopIds: [itemPluginId(ORGANIZE_ITEM_ID)],
      betaIds: [],
      officialIds: [itemPluginId('shell')],
    }, storage, { nextEdition: true })
    expect(loadedNext.categories[0]?.name).toBe('next 预设')
    expect(loadedNext.categories[0]?.pluginIds).toEqual([itemPluginId(ORGANIZE_ITEM_ID)])

    // Legacy "桌面预设" also migrates to "next 预设" on Next edition, and is removed on non-Next edition.
    storage.setItem(ORGANIZE_STATE_STORAGE_KEY, JSON.stringify({
      version: 1,
      categories: [
        { id: DESKTOP_CATEGORY_ID, name: '桌面预设', preset: 'desktop', pluginIds: [bundlePluginId(REMOTE_CONTROL_BUNDLE)] },
        { id: OFFICIAL_BUILTIN_CATEGORY_ID, name: '内置插件配置', preset: 'official', pluginIds: [itemPluginId('shell')] },
      ],
      dismissedPresetPlugins: { [DESKTOP_CATEGORY_ID]: [itemPluginId(COMPUTER_USE_ITEM_ID)] },
    }))
    const migratedNext = loadOrganizeState(true, {
      desktopIds: [bundlePluginId(REMOTE_CONTROL_BUNDLE)],
      betaIds: [],
      officialIds: [itemPluginId('shell')],
    }, storage, { nextEdition: true })
    expect(migratedNext.categories[0]?.name).toBe('next 预设')

    const loadedStandard = loadOrganizeState(true, {
      desktopIds: [],
      betaIds: [],
      officialIds: [itemPluginId('shell')],
    }, storage, { nextEdition: false })
    expect(loadedStandard.categories.map(c => c.id)).toEqual([OFFICIAL_BUILTIN_CATEGORY_ID])
    expect(loadedStandard.dismissedPresetPlugins[DESKTOP_CATEGORY_ID]).toBeUndefined()
  })

  it('respects dismissed preset plugins on reload while still seeding newly discovered presets', () => {
    const storage = createMemoryStorage()
    const seeds = {
      desktopIds: [itemPluginId(ORGANIZE_ITEM_ID)],
      betaIds: [bundlePluginId('@deepseek-ai/dsh-im-bundle')],
      officialIds: [itemPluginId('shell')],
    }
    let state = createDefaultOrganizeState(true, seeds)
    state = removePluginFromCategory(state, BETA_CATEGORY_ID, bundlePluginId('@deepseek-ai/dsh-im-bundle')).state
    saveOrganizeState(state, storage)

    const reloaded = loadOrganizeState(true, {
      ...seeds,
      betaIds: [bundlePluginId('@deepseek-ai/dsh-im-bundle'), bundlePluginId('@deepseek-ai/dsh-client-ui-sidechat')],
    }, storage)
    const betaCat = reloaded.categories.find(c => c.id === BETA_CATEGORY_ID)!
    expect(betaCat.pluginIds).toEqual([bundlePluginId('@deepseek-ai/dsh-client-ui-sidechat')])

    // Explicit re-assign clears dismissal.
    const readded = assignPluginToCategory(reloaded, BETA_CATEGORY_ID, bundlePluginId('@deepseek-ai/dsh-im-bundle')).state
    const synced = syncPresetCategories(readded, {
      ...seeds,
      betaIds: [bundlePluginId('@deepseek-ai/dsh-im-bundle'), bundlePluginId('@deepseek-ai/dsh-client-ui-sidechat')],
    })
    expect(synced.categories.find(c => c.id === BETA_CATEGORY_ID)?.pluginIds).toContain(bundlePluginId('@deepseek-ai/dsh-im-bundle'))
  })

  it('prevents removing individual plugins from 内置插件配置 while still allowing category deletion and experimental badge detection', () => {
    const catalog = buildPluginCatalog({
      bundles: [
        makeBundle({ name: '@deepseek-ai/dsh-timeline', enabled: true, meta: { title: '时间线' } }),
        makeBundle({ name: '@deepseek-ai/dsh-experimental-voice-input-bundle', enabled: false, meta: { title: '语音输入' } }),
        makeBundle({ name: 'community-notes', enabled: true, meta: { title: '社区笔记' } }),
      ],
      officialItems: [
        { id: 'shell', label: '终端' },
        { id: 'subagent', label: '子智能体' },
      ],
      betaBundleNames: [],
      resolveText: text => String(text),
    })

    expect(catalog.byId.get(bundlePluginId('@deepseek-ai/dsh-timeline'))?.experimental).toBe(true)
    expect(catalog.byId.get(bundlePluginId('@deepseek-ai/dsh-experimental-voice-input-bundle'))?.experimental).toBe(true)
    expect(catalog.byId.get(bundlePluginId('community-notes'))?.experimental).toBe(false)

    let state = createDefaultOrganizeState(true, catalog.seeds)
    const attemptedRemove = removePluginFromCategory(state, OFFICIAL_BUILTIN_CATEGORY_ID, itemPluginId('shell'))
    expect(attemptedRemove.removed).toBe(false)
    expect(attemptedRemove.state.categories.find(c => c.id === OFFICIAL_BUILTIN_CATEGORY_ID)?.pluginIds).toEqual([
      itemPluginId('shell'),
      itemPluginId('subagent'),
    ])

    const attemptedToggle = togglePluginInCategory(state, OFFICIAL_BUILTIN_CATEGORY_ID, itemPluginId('shell'))
    expect(attemptedToggle.member).toBe(true)

    // Dragging an item from 内置插件配置 to another category copies it without removing it from 内置插件配置.
    state = movePluginBetweenCategories(state, OFFICIAL_BUILTIN_CATEGORY_ID, BETA_CATEGORY_ID, itemPluginId('shell'))
    expect(state.categories.find(c => c.id === OFFICIAL_BUILTIN_CATEGORY_ID)?.pluginIds).toContain(itemPluginId('shell'))
    expect(state.categories.find(c => c.id === BETA_CATEGORY_ID)?.pluginIds).toContain(itemPluginId('shell'))

    // Reordering inside 内置插件配置 and deleting the category itself remain supported.
    state = reorderPluginInCategory(state, OFFICIAL_BUILTIN_CATEGORY_ID, itemPluginId('subagent'), itemPluginId('shell'), 'before')
    expect(state.categories.find(c => c.id === OFFICIAL_BUILTIN_CATEGORY_ID)?.pluginIds).toEqual([
      itemPluginId('subagent'),
      itemPluginId('shell'),
    ])
    state = deleteCategory(state, OFFICIAL_BUILTIN_CATEGORY_ID)
    expect(state.categories.some(c => c.id === OFFICIAL_BUILTIN_CATEGORY_ID)).toBe(false)
  })

  it('filters plugins by all, enabled, disabled, and search text', () => {
    const catalog = buildPluginCatalog({
      bundles: [
        makeBundle({ name: 'alpha', enabled: true, meta: { title: 'Alpha Tool', description: 'Code helper' } }),
        makeBundle({ name: 'beta', enabled: false, meta: { title: 'Beta Notes', description: 'Markdown' } }),
      ],
      officialItems: [{ id: 'shell', label: '终端' }],
      betaBundleNames: [],
      resolveText: text => String(text),
    })

    expect(filterPlugins(catalog.entries, 'all', '')).toHaveLength(3)
    expect(filterPlugins(catalog.entries, 'enabled', '').map(e => e.rawId)).toEqual(['shell', 'alpha'])
    expect(filterPlugins(catalog.entries, 'disabled', '').map(e => e.rawId)).toEqual(['beta'])
    expect(filterPlugins(catalog.entries, 'all', 'markdown').map(e => e.rawId)).toEqual(['beta'])
    expect(filterPlugins(catalog.entries, 'enabled', '终端').map(e => e.rawId)).toEqual(['shell'])
  })

  it('orders left-sidebar plugins as uncategorized -> categorized -> disabled and reacts to category changes', () => {
    const catalog = buildPluginCatalog({
      bundles: [
        makeBundle({ name: 'alpha-uncat-on', enabled: true, meta: { title: 'Alpha Enabled Uncategorized' } }),
        makeBundle({ name: 'beta-cat-on', enabled: true, meta: { title: 'Beta Enabled Categorized' } }),
        makeBundle({ name: 'gamma-uncat-off', enabled: false, meta: { title: 'Gamma Disabled Uncategorized' } }),
        makeBundle({ name: 'delta-cat-off', enabled: false, meta: { title: 'Delta Disabled Categorized' } }),
        makeBundle({ name: 'zeta-uncat-on', enabled: true, meta: { title: 'Zeta Enabled Uncategorized' } }),
      ],
      officialItems: [{ id: 'shell', label: '终端' }],
      betaBundleNames: ['beta-cat-on', 'delta-cat-off'],
      resolveText: text => String(text),
    })

    let state = createDefaultOrganizeState(true, catalog.seeds)
    // Initially:
    // - enabled uncategorized: alpha-uncat-on, zeta-uncat-on
    // - enabled categorized: shell (in official), beta-cat-on (in beta)
    // - disabled: gamma-uncat-off (uncategorized), delta-cat-off (categorized in beta)
    expect(sortSidebarPlugins(catalog.entries, state).map(e => e.rawId)).toEqual([
      'alpha-uncat-on',
      'zeta-uncat-on',
      'shell',
      'beta-cat-on',
      'gamma-uncat-off',
      'delta-cat-off',
    ])

    expect(groupSidebarPlugins(catalog.entries, state).map(g => [g.key, g.entries.map(e => e.rawId)])).toEqual([
      ['uncategorized', ['alpha-uncat-on', 'zeta-uncat-on']],
      ['categorized', ['shell', 'beta-cat-on']],
      ['disabled', ['gamma-uncat-off', 'delta-cat-off']],
    ])

    // Categorizing alpha-uncat-on immediately moves it from uncategorized -> categorized.
    const created = addCategory(state, '常用工具', [bundlePluginId('alpha-uncat-on')], () => 'cat-fav')!
    state = created.state
    expect(groupSidebarPlugins(catalog.entries, state).map(g => [g.key, g.entries.map(e => e.rawId)])).toEqual([
      ['uncategorized', ['zeta-uncat-on']],
      ['categorized', ['shell', 'beta-cat-on', 'alpha-uncat-on']],
      ['disabled', ['gamma-uncat-off', 'delta-cat-off']],
    ])

    // Works cleanly with status filters too.
    const enabledOnly = filterPlugins(catalog.entries, 'enabled', '')
    expect(groupSidebarPlugins(enabledOnly, state).map(g => g.key)).toEqual(['uncategorized', 'categorized'])
    const disabledOnly = filterPlugins(catalog.entries, 'disabled', '')
    expect(groupSidebarPlugins(disabledOnly, state).map(g => [g.key, g.entries.map(e => e.rawId)])).toEqual([
      ['disabled', ['gamma-uncat-off', 'delta-cat-off']],
    ])
  })

  it('detects Next edition from Next-specific slots or beta bundles and returns false on standard DSH', () => {
    const makeCtx = (slotMap: Record<string, readonly unknown[]>): OrganizeClientContext => ({
      slots: {
        register: () => () => {},
        entries: (name: string) => slotMap[name] ?? [],
      },
      locale: { bind: () => (k: string) => k, resolveText: () => '' },
      remote: { $on: () => () => {}, pluginManager: {} as any },
      on: () => () => {},
    })

    // Standard DSH has only official items and no plugins.group beta slot.
    expect(detectNextEdition(makeCtx({
      'plugins.item': [{ options: { id: 'shell' } }, { options: { id: 'subagent' } }],
    }))).toBe(false)

    // Next edition registers plugins.group id='beta' or desktop-next-computer-use item/hidden item.
    expect(detectNextEdition(makeCtx({
      'plugins.group': [{ options: { id: 'beta' } }],
    }))).toBe(true)
    expect(detectNextEdition(makeCtx({
      'plugins.item.hidden': [{ options: { key: COMPUTER_USE_ITEM_ID } }],
    }))).toBe(true)
    expect(detectNextEdition(makeCtx({}), ['@deepseek-ai/dsh-im-bundle'])).toBe(true)
  })

  it('persists enabled and placement state cleanly in storage', () => {
    const storage = createMemoryStorage()
    expect(readOrganizeEnabled(storage)).toBe(true)
    writeOrganizeEnabled(false, storage)
    expect(readOrganizeEnabled(storage)).toBe(false)
    writeOrganizeEnabled(true, storage)
    expect(readOrganizeEnabled(storage)).toBe(true)

    expect(readOrganizePlacement(storage)).toEqual({ sidebar: false, conversation: false })
    writeOrganizePlacement({ sidebar: true, conversation: false }, storage)
    expect(readOrganizePlacement(storage)).toEqual({ sidebar: true, conversation: false })
    writeOrganizePlacement({ sidebar: true, conversation: true }, storage)
    expect(readOrganizePlacement(storage)).toEqual({ sidebar: true, conversation: true })
  })

  it('supports drag-and-drop reordering of categories and plugins within or across categories', () => {
    const seeds = {
      desktopIds: [itemPluginId(ORGANIZE_ITEM_ID), bundlePluginId(REMOTE_CONTROL_BUNDLE)],
      betaIds: [bundlePluginId('@deepseek-ai/dsh-im-bundle')],
      officialIds: [itemPluginId('shell'), itemPluginId('subagent')],
    }
    let state = createDefaultOrganizeState(true, seeds, { nextEdition: true })
    state = reorderCategories(state, OFFICIAL_BUILTIN_CATEGORY_ID, DESKTOP_CATEGORY_ID, 'before')
    expect(state.categories.map(c => c.id)).toEqual([
      OFFICIAL_BUILTIN_CATEGORY_ID,
      DESKTOP_CATEGORY_ID,
      BETA_CATEGORY_ID,
    ])
    // Move desktop presets after beta.
    state = reorderCategories(state, DESKTOP_CATEGORY_ID, BETA_CATEGORY_ID, 'after')
    expect(state.categories.map(c => c.id)).toEqual([
      OFFICIAL_BUILTIN_CATEGORY_ID,
      BETA_CATEGORY_ID,
      DESKTOP_CATEGORY_ID,
    ])

    // Reorder plugins within a category.
    state = reorderPluginInCategory(state, OFFICIAL_BUILTIN_CATEGORY_ID, itemPluginId('subagent'), itemPluginId('shell'), 'before')
    expect(state.categories[0]!.pluginIds).toEqual([itemPluginId('subagent'), itemPluginId('shell')])

    // Insert a catalog plugin at a specific position.
    state = insertPluginIntoCategory(state, OFFICIAL_BUILTIN_CATEGORY_ID, bundlePluginId('alpha'), itemPluginId('shell'), 'before')
    expect(state.categories[0]!.pluginIds).toEqual([
      itemPluginId('subagent'),
      bundlePluginId('alpha'),
      itemPluginId('shell'),
    ])

    // Move a plugin across categories into a target position.
    state = movePluginBetweenCategories(
      state,
      BETA_CATEGORY_ID,
      OFFICIAL_BUILTIN_CATEGORY_ID,
      bundlePluginId('@deepseek-ai/dsh-im-bundle'),
      itemPluginId('subagent'),
      'after',
    )
    expect(state.categories.find(c => c.id === BETA_CATEGORY_ID)?.pluginIds).toEqual([])
    expect(state.categories[0]!.pluginIds).toEqual([
      itemPluginId('subagent'),
      bundlePluginId('@deepseek-ai/dsh-im-bundle'),
      bundlePluginId('alpha'),
      itemPluginId('shell'),
    ])
  })
})

describe('registerOrganizePlugin and standalone slot registration', () => {
  it('registers plugins.tab, hidden item, and toggles sidebar and conversation entries live', () => {
    const storage = createMemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const activeSlots = new Map<string, Record<string, any>>()
    const locale = { language: 'zh' }
    const ctx: any = {
      locale: { bind: () => (key: string) => (key === 'language' ? locale.language : key) },
      slots: {
        inject: (_name: string, fn: () => unknown) => fn(),
        register: (options: Record<string, any>) => {
          const key = `${options.name}:${options.id ?? options.key}`
          activeSlots.set(key, options)
          return () => { activeSlots.delete(key) }
        },
      },
    }

    const dispose = registerOrganizePlugin(ctx as OrganizeClientContext, ['@deepseek-ai/dsh-im-bundle'])
    const tab = activeSlots.get(`plugins.tab:${ORGANIZE_TAB_ID}`)!
    expect(tab).toBeDefined()
    expect(tab.label()).toBe('整理')
    expect(activeSlots.get(`plugins.item:${ORGANIZE_ITEM_ID}`)?.label()).toBe('插件整理')
    expect(activeSlots.has(`main:${ORGANIZE_PANEL_ID}`)).toBe(true)
    expect(activeSlots.has(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)).toBe(false)
    expect(activeSlots.has(`conversation.view:${ORGANIZE_PANEL_ID}`)).toBe(false)
    expect(activeSlots.has(`plugins.item:${ORGANIZE_ITEM_ID}`)).toBe(true)
    expect(activeSlots.has(`plugins.item.hidden:${ORGANIZE_ITEM_ID}`)).toBe(true)
    expect(activeSlots.has(`plugins.detail.actions:${ORGANIZE_ITEM_ID}`)).toBe(true)

    // Turn on left sidebar & conversation view entries dynamically.
    const runtime = getOrganizeRuntime(ctx as OrganizeClientContext)
    runtime.setPlacement({ sidebar: true })
    expect(activeSlots.get(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)?.label()).toBe('插件整理')
    expect(activeSlots.has(`conversation.view:${ORGANIZE_PANEL_ID}`)).toBe(false)

    runtime.setPlacement({ conversation: true })
    expect(activeSlots.get(`conversation.view:${ORGANIZE_PANEL_ID}`)?.label()).toBe('插件整理')

    locale.language = 'en'
    expect(tab.label()).toBe('Organize')
    expect(activeSlots.get(`plugins.item:${ORGANIZE_ITEM_ID}`)?.label()).toBe('Plugin Organize')
    expect(activeSlots.get(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)?.label()).toBe('Organize')
    expect(activeSlots.get(`conversation.view:${ORGANIZE_PANEL_ID}`)?.label()).toBe('Organize')

    // Disabling the plugin removes tab, sidebar, conversation, and main entries cleanly.
    runtime.setEnabled(false)
    expect(activeSlots.has(`plugins.tab:${ORGANIZE_TAB_ID}`)).toBe(false)
    expect(activeSlots.has(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)).toBe(false)
    expect(activeSlots.has(`conversation.view:${ORGANIZE_PANEL_ID}`)).toBe(false)
    expect(activeSlots.has(`main:${ORGANIZE_PANEL_ID}`)).toBe(false)

    // Re-enabling restores them.
    runtime.setEnabled(true)
    expect(activeSlots.has(`plugins.tab:${ORGANIZE_TAB_ID}`)).toBe(true)
    expect(activeSlots.has(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)).toBe(true)
    expect(activeSlots.has(`conversation.view:${ORGANIZE_PANEL_ID}`)).toBe(true)

    dispose()
    expect(activeSlots.size).toBe(0)
  })

  it('registers standalone plugins.tab, plugins.bundle.config, and placement entries via apply(ctx), and withdraws them on dispose or uninstall', async () => {
    const storage = createMemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const activeSlots = new Map<string, Record<string, any>>()
    const dictionaries = new Map<string, Record<string, Record<string, string>>>()
    const effectCleanups: (() => void)[] = []
    const styleRemove = vi.fn()
    let activeLang = 'zh'
    let managerChanged: (() => void) | undefined
    let currentBundles: BundleInfo[] = [
      makeBundle({ name: '@deepseek-ai/dsh-im-bundle', enabled: true }),
      makeBundle({ name: ORGANIZE_PACKAGE_NAME, enabled: true }),
    ]
    const ctx: any = {
      effect: (fn: () => unknown) => {
        const dispose = fn()
        if (typeof dispose === 'function') effectCleanups.push(dispose as () => void)
      },
      on: () => () => {},
      remote: {
        $on: (event: string, listener: () => void) => {
          if (event === 'plugin-manager/changed') managerChanged = listener
          return () => { if (managerChanged === listener) managerChanged = undefined }
        },
        pluginManager: {
          listBundles: async () => ({ ok: true as const, value: currentBundles }),
        },
      },
      locale: {
        register: (ns: string, dict: Record<string, Record<string, string>>) => {
          dictionaries.set(ns, dict)
          return () => { dictionaries.delete(ns) }
        },
        bind: (ns: string) => (key: string) => dictionaries.get(ns)?.[activeLang]?.[key] ?? key,
      },
      slots: {
        inject: (_name: string, fn: () => unknown) => fn(),
        register: (options: Record<string, any>) => {
          activeSlots.set(`${options.name}:${options.id ?? options.key}`, options)
          return () => { activeSlots.delete(`${options.name}:${options.id ?? options.key}`) }
        },
      },
    }
    vi.stubGlobal('document', {
      createElement: () => ({ dataset: {}, textContent: '', remove: styleRemove }),
      head: { append: vi.fn() },
    })

    applyStandalone(ctx as Context)
    await Promise.resolve()
    await Promise.resolve()
    const tab = activeSlots.get(`plugins.tab:${ORGANIZE_TAB_ID}`)!
    expect(tab).toBeDefined()
    expect(tab.label()).toBe('整理')
    expect(activeSlots.has(`plugins.bundle.config:${ORGANIZE_PACKAGE_NAME}`)).toBe(true)
    expect(activeSlots.has(`main:${ORGANIZE_PANEL_ID}`)).toBe(true)

    const runtime = getOrganizeRuntime(ctx as OrganizeClientContext)
    runtime.setPlacement({ sidebar: true, conversation: true })
    expect(activeSlots.get(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)?.label()).toBe('插件整理')
    expect(activeSlots.get(`conversation.view:${ORGANIZE_PANEL_ID}`)?.label()).toBe('插件整理')

    activeLang = 'en'
    expect(tab.label()).toBe('Organize')
    expect(activeSlots.get(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)?.label()).toBe('Organize')

    // Simulating uninstall (bundle removed from Host listBundles) immediately unregisters the tab & entries.
    currentBundles = [makeBundle({ name: '@deepseek-ai/dsh-im-bundle', enabled: true })]
    managerChanged?.()
    await Promise.resolve()
    await Promise.resolve()
    expect(activeSlots.size).toBe(0)
    expect(styleRemove).toHaveBeenCalledTimes(1)

    // Reinstalling & enabling restores them cleanly.
    currentBundles = [
      makeBundle({ name: '@deepseek-ai/dsh-im-bundle', enabled: true }),
      makeBundle({ name: ORGANIZE_PACKAGE_NAME, enabled: true }),
    ]
    managerChanged?.()
    await Promise.resolve()
    await Promise.resolve()
    expect(activeSlots.has(`plugins.tab:${ORGANIZE_TAB_ID}`)).toBe(true)
    expect(activeSlots.has(`sidebar.panellist:${ORGANIZE_PANEL_ID}`)).toBe(true)

    // Full Cordis fiber disposal tears down every slot, locale, and style cleanly.
    for (const cleanup of effectCleanups.reverse()) cleanup()
    expect(activeSlots.size).toBe(0)
    expect(dictionaries.size).toBe(0)
    expect(styleRemove).toHaveBeenCalledTimes(2)
  })

  it('persists clamped sidebar width and supports batch category deletion', () => {
    const storage = createMemoryStorage()
    expect(readOrganizeSidebarWidth(storage)).toBe(DEFAULT_SIDEBAR_WIDTH)
    expect(clampSidebarWidth(100)).toBe(MIN_SIDEBAR_WIDTH)
    expect(clampSidebarWidth(900)).toBe(MAX_SIDEBAR_WIDTH)
    expect(clampSidebarWidth(480, 380)).toBe(380)
    expect(clampSidebarWidth(Number.NaN)).toBe(DEFAULT_SIDEBAR_WIDTH)

    writeOrganizeSidebarWidth(360, storage)
    expect(readOrganizeSidebarWidth(storage)).toBe(360)
    writeOrganizeSidebarWidth(999, storage)
    expect(readOrganizeSidebarWidth(storage)).toBe(MAX_SIDEBAR_WIDTH)

    const initial = createDefaultOrganizeState(true, {
      desktopIds: [bundlePluginId(REMOTE_CONTROL_BUNDLE)],
      betaIds: [bundlePluginId('@deepseek-ai/dsh-im-bundle')],
      officialIds: [itemPluginId('shell')],
    }, { nextEdition: true })
    const withCustom = addCategory(initial, '临时分组', [], () => 'cat-temp')!.state
    const afterBatch = deleteCategories(withCustom, [OFFICIAL_BUILTIN_CATEGORY_ID, 'cat-temp'])
    expect(afterBatch.categories.map(category => category.id)).toEqual([
      DESKTOP_CATEGORY_ID,
      BETA_CATEGORY_ID,
    ])
  })
})

describe('DSH 0.2.2+ manifest and runtime compatibility', () => {
  it('aligns engines.dsh with its DSH peer range, localized display titles, and required client injections', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      name: string
      engines: Record<string, string>
      peerDependencies: Record<string, string>
      dsh: { client: { inject: string[] } }
    }
    const zhLocale = JSON.parse(readFileSync(new URL('../locale/zh.json', import.meta.url), 'utf8')) as {
      meta: { title: string }
    }
    const enLocale = JSON.parse(readFileSync(new URL('../locale/en.json', import.meta.url), 'utf8')) as {
      meta: { title: string }
    }
    expect(manifest.name).toBe('@agents-anywhere/dsh-organize')
    expect(manifest.engines.dsh).toBe('>=0.2.2-rc.3 <0.3.0-0 || >=0.3.0-alpha.1 <0.4.0-0')
    expect(manifest.peerDependencies['@deepseek-ai/dsh-client-ui-primitives']).toBe(manifest.engines.dsh)
    expect(manifest.dsh.client.inject).toContain('@deepseek-ai/dsh-api-remotes')
    expect(zhLocale.meta.title).not.toBe(manifest.name)
    expect(enLocale.meta.title).not.toBe(manifest.name)
  })

  it('calls listBundles with options on DSH 0.3.x and falls back to 0-arg on DSH 0.2.x strict gateway', async () => {
    const sample = [makeBundle({ name: '@deepseek-ai/dsh-im-bundle', enabled: true })]
    const calls030: unknown[][] = []
    const res030 = await listBundlesCompat({
      listBundles: async (...args: unknown[]) => {
        calls030.push(args)
        if (args.length !== 1) throw new Error('client api: pluginManager/listBundles expected 1 argument(s), got 0')
        return { ok: true as const, value: sample }
      },
      setBundleEnabled: async () => ({ ok: true as const, value: {} }),
      setPluginEnabled: async () => ({ ok: true as const, value: {} }),
    })
    expect(calls030).toEqual([[{}]])
    expect(res030).toEqual({ ok: true, value: sample })

    const calls023: unknown[][] = []
    const res023 = await listBundlesCompat({
      listBundles: async (...args: unknown[]) => {
        calls023.push(args)
        if (args.length !== 0) throw new Error('client api: pluginManager/listBundles expected 0 argument(s), got 1')
        return { ok: true as const, value: sample }
      },
      setBundleEnabled: async () => ({ ok: true as const, value: {} }),
      setPluginEnabled: async () => ({ ok: true as const, value: {} }),
    })
    expect(calls023).toEqual([[{}], []])
    expect(res023).toEqual({ ok: true, value: sample })
  })

  it('only accesses @deepseek-ai/dsh-client-ui-primitives exports compatible with DSH 0.2.2-rc.3+ (or guarded optional 0.2.3+ icons)', () => {
    const allowedIn022 = new Set([
      'Button',
      'IconChevronDownOutlineRegular',
      'IconChevronRightOutlineRegular',
      'IconCloseOutlineRegular',
      'IconEditOutlineRegular',
      'IconEllipsisOutlineRegular',
      'IconFolderCloseRegular',
      'IconFolderOpenOutlineRegular',
      'IconPlusOutlineRegular',
      'IconSearchOutlineRegular',
      'IconTrashOutlineRegular',
      'Input',
      'Menu',
      'Modal',
      'PluginArtworkDefault',
      'PluginArtworkLoop',
      'PluginArtworkSearch',
      'PluginArtworkSubagent',
      'PluginArtworkTerminal',
      'SegmentedControl',
      'StateDot',
      'Switch',
      'Tag',
      'Toast',
      'Tooltip',
    ])
    // 0.2.3+ optional icons guarded with a runtime fallback when undefined on 0.2.2-rc.x.
    const guardedOptional = new Set(['IconDragDotsFillRegular'])
    const bundle = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const used = new Set(
      [...bundle.matchAll(/_deepseek_ai_dsh_client_ui_primitives\.([A-Za-z0-9_$]+)/g)].map(match => match[1]!),
    )
    expect(used.size).toBeGreaterThan(0)
    const unsupported = [...used].filter(symbol => !allowedIn022.has(symbol) && !guardedOptional.has(symbol))
    expect(unsupported).toEqual([])
  })
})
