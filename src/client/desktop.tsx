/** Desktop and standalone entry registration for dsh-organize: Plugins tab, sidebar/conversation placement, and detail page. */
import { useEffect, useState, type ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import { Button, StateDot, Switch, Toast } from '@deepseek-ai/dsh-client-ui-primitives'
import {
  OrganizeDetailIllustration,
  OrganizePluginArtwork,
  OrganizeSidebarGlyph,
  type CustomItemArtworkRenderer,
} from './artwork.tsx'
import type { OrganizeClientContext } from './context.ts'
import { OrganizePanel } from './OrganizePanel.tsx'
import {
  ORGANIZE_ITEM_ID,
  ORGANIZE_PACKAGE_NAME,
  ORGANIZE_PANEL_ID,
  ORGANIZE_TAB_ID,
  readOrganizeEnabled,
  readOrganizePlacement,
  writeOrganizeEnabled,
  writeOrganizePlacement,
  type OrganizePlacement,
} from './store.ts'

export { OrganizePluginArtwork, OrganizeSidebarGlyph, type CustomItemArtworkRenderer } from './artwork.tsx'
export { installOrganizeStyles } from './styles.ts'
export { COMPUTER_USE_ITEM_ID, ORGANIZE_ITEM_ID, ORGANIZE_PACKAGE_NAME, ORGANIZE_PANEL_ID, ORGANIZE_TAB_ID } from './store.ts'

export interface OrganizeRuntime {
  enabled: boolean
  placement: OrganizePlacement
  listeners: Set<() => void>
  setEnabled(next: boolean): void
  setPlacement(patch: Partial<OrganizePlacement>): void
}

const runtimes = new WeakMap<object, OrganizeRuntime>()

function notifyRuntime(runtime: OrganizeRuntime): void {
  for (const listener of runtime.listeners) listener()
}

export function getOrganizeRuntime(context: OrganizeClientContext): OrganizeRuntime {
  let runtime = runtimes.get(context)
  if (!runtime) {
    runtime = {
      enabled: readOrganizeEnabled(),
      placement: readOrganizePlacement(),
      listeners: new Set(),
      setEnabled(next: boolean) {
        if (this.enabled === next) return
        this.enabled = next
        writeOrganizeEnabled(next)
        notifyRuntime(this)
      },
      setPlacement(patch: Partial<OrganizePlacement>) {
        const next: OrganizePlacement = {
          sidebar: patch.sidebar ?? this.placement.sidebar,
          conversation: patch.conversation ?? this.placement.conversation,
        }
        if (next.sidebar === this.placement.sidebar && next.conversation === this.placement.conversation) return
        this.placement = next
        writeOrganizePlacement(next)
        notifyRuntime(this)
      },
    }
    runtimes.set(context, runtime)
  }
  return runtime
}

function useOrganizeRuntime(context: OrganizeClientContext): OrganizeRuntime {
  const runtime = getOrganizeRuntime(context)
  const [, bump] = useState(0)
  useEffect(() => {
    const listener = (): void => { bump(v => v + 1) }
    runtime.listeners.add(listener)
    return () => { runtime.listeners.delete(listener) }
  }, [runtime])
  return runtime
}

export function organizeTitle(zh: boolean): string {
  return zh ? '插件整理' : 'Plugin Organize'
}

export function organizeDescription(zh: boolean): string {
  return zh
    ? '在插件页添加“整理”标签页，支持自定义分类、鼠标拖拽归类、下拉多选分组与状态筛选。'
    : 'Adds an Organize tab to Plugins with custom categories, drag-and-drop or menu grouping, and status filters.'
}

function mountSlot(
  ctx: OrganizeClientContext,
  slotName: string,
  options: Record<string, unknown>,
  component: (props: any) => any,
): () => void {
  let innerDispose: (() => void) | undefined
  let outerDispose: (() => void) | undefined
  if (typeof ctx.slots.inject === 'function') {
    const result = ctx.slots.inject(slotName, () => {
      innerDispose = ctx.slots.register(options, component)
      return innerDispose
    })
    if (typeof result === 'function') outerDispose = result
  } else {
    innerDispose = ctx.slots.register(options, component)
  }
  return () => {
    if (outerDispose) {
      outerDispose()
      outerDispose = undefined
    } else if (innerDispose) {
      innerDispose()
    }
    innerDispose = undefined
  }
}

export interface RegisterOrganizeEntriesOptions {
  readonly betaBundles?: readonly string[]
  readonly localeNamespace: string
  readonly includeDesktopItems?: boolean
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
  readonly respectEnabled?: boolean
}

/**
 * Keep the optional left-sidebar main panel (`main` + `sidebar.panellist`) and conversation view (`conversation.view`)
 * synced with the user's placement toggles. Shared by both Desktop and standalone DSH package loading.
 */
export function registerOrganizeEntries(
  ctx: OrganizeClientContext,
  options: RegisterOrganizeEntriesOptions,
): () => void {
  const runtime = getOrganizeRuntime(ctx)
  const betaBundles = options.betaBundles ?? []
  const includeDesktopItems = options.includeDesktopItems ?? true
  const respectEnabled = options.respectEnabled ?? true

  const isZh = (): boolean => {
    try {
      return ctx.locale.bind(options.localeNamespace)('language') === 'zh'
    } catch {
      return false
    }
  }
  const entryLabel = (): string => (isZh() ? '插件整理' : 'Organize')

  const face = () => ({
    context: ctx,
    betaBundles,
    includeDesktopItems,
    renderItemArtwork: options.renderItemArtwork,
  })

  let disposeMain: (() => void) | undefined
  let disposeSidebar: (() => void) | undefined
  let disposeConversation: (() => void) | undefined

  const sync = (): void => {
    const active = respectEnabled ? runtime.enabled : true
    const wantSidebar = active && runtime.placement.sidebar
    const wantConversation = active && runtime.placement.conversation

    if (active && !disposeMain) {
      disposeMain = mountSlot(ctx, 'main', {
        name: 'main',
        key: ORGANIZE_PANEL_ID,
        locale: options.localeNamespace,
        inject: face,
      }, OrganizeStandalonePage)
    } else if (!active && disposeMain) {
      disposeMain()
      disposeMain = undefined
    }

    if (wantSidebar && !disposeSidebar) {
      disposeSidebar = mountSlot(ctx, 'sidebar.panellist', {
        name: 'sidebar.panellist',
        id: ORGANIZE_PANEL_ID,
        order: 25,
        locale: options.localeNamespace,
        label: entryLabel,
      }, OrganizeSidebarGlyph)
    } else if (!wantSidebar && disposeSidebar) {
      disposeSidebar()
      disposeSidebar = undefined
    }

    if (wantConversation && !disposeConversation) {
      disposeConversation = mountSlot(ctx, 'conversation.view', {
        name: 'conversation.view',
        id: ORGANIZE_PANEL_ID,
        order: 55,
        locale: options.localeNamespace,
        label: entryLabel,
        inject: face,
      }, OrganizeConversationView)
    } else if (!wantConversation && disposeConversation) {
      disposeConversation()
      disposeConversation = undefined
    }
  }

  sync()
  const onRuntimeChange = (): void => { sync() }
  runtime.listeners.add(onRuntimeChange)

  return () => {
    runtime.listeners.delete(onRuntimeChange)
    disposeConversation?.()
    disposeSidebar?.()
    disposeMain?.()
    disposeConversation = undefined
    disposeSidebar = undefined
    disposeMain = undefined
  }
}

export interface RegisterOrganizeOptions {
  readonly betaBundles: readonly string[]
  readonly localeNamespace?: string
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
}

/**
 * Register the pure-frontend dsh-organize plugin inside Desktop:
 * - Contributes the "整理 / Organize" tab to `plugins.tab` while enabled (zero cost when disabled).
 * - Syncs optional left-sidebar and conversation-view entries with the display toggles.
 * - Registers its hidden `plugins.item` + `plugins.detail.actions` so clicking the overview card opens its detail page.
 */
export function registerOrganizePlugin(
  ctx: OrganizeClientContext,
  options: readonly string[] | RegisterOrganizeOptions,
): () => void {
  const resolved: RegisterOrganizeOptions = Array.isArray(options)
    ? { betaBundles: options }
    : options as RegisterOrganizeOptions
  const localeNs = resolved.localeNamespace ?? 'desktop-next'
  const runtime = getOrganizeRuntime(ctx)
  let disposeTab: (() => void) | undefined

  const isZh = (): boolean => {
    try {
      return ctx.locale.bind(localeNs)('language') === 'zh'
    } catch {
      return false
    }
  }

  const syncTabRegistration = (): void => {
    if (runtime.enabled && !disposeTab) {
      disposeTab = ctx.slots.register({
        name: 'plugins.tab',
        id: ORGANIZE_TAB_ID,
        order: 50,
        locale: localeNs,
        label: () => (isZh() ? '整理' : 'Organize'),
        inject: () => ({
          context: ctx,
          betaBundles: resolved.betaBundles,
          renderItemArtwork: resolved.renderItemArtwork,
        }),
      }, OrganizeTabView)
    } else if (!runtime.enabled && disposeTab) {
      disposeTab()
      disposeTab = undefined
    }
  }

  syncTabRegistration()
  const onRuntimeChange = (): void => { syncTabRegistration() }
  runtime.listeners.add(onRuntimeChange)

  const disposeEntries = registerOrganizeEntries(ctx, {
    betaBundles: resolved.betaBundles,
    localeNamespace: localeNs,
    includeDesktopItems: true,
    renderItemArtwork: resolved.renderItemArtwork,
    respectEnabled: true,
  })

  const item = ctx.slots.register({
    name: 'plugins.item',
    id: ORGANIZE_ITEM_ID,
    label: () => organizeTitle(isZh()),
    locale: localeNs,
    inject: () => ({ context: ctx }),
  }, OrganizeItemDetail)
  const hiddenItem = ctx.slots.register({ name: 'plugins.item.hidden', key: ORGANIZE_ITEM_ID }, () => null)
  const actions = ctx.slots.register({
    name: 'plugins.detail.actions',
    id: ORGANIZE_ITEM_ID,
    locale: localeNs,
    inject: () => ({ context: ctx }),
  }, OrganizeDetailActions)

  return () => {
    runtime.listeners.delete(onRuntimeChange)
    disposeEntries()
    disposeTab?.()
    disposeTab = undefined
    actions()
    hiddenItem()
    item()
  }
}

interface OrganizeViewInjected {
  readonly t: (key: string) => string
  readonly context: OrganizeClientContext
  readonly betaBundles: readonly string[]
  readonly includeDesktopItems?: boolean
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
}

function OrganizeTabView(props: PropsRuntime<'plugins.tab'> & OrganizeViewInjected): ReactNode {
  const runtime = useOrganizeRuntime(props.context)
  const zh = props.t('language') === 'zh'
  return (
    <OrganizePanel
      context={props.context}
      openPackage={props.openPackage}
      betaBundles={props.betaBundles}
      renderItemArtwork={props.renderItemArtwork}
      zh={zh}
      organizeDescriptionText={organizeDescription(zh)}
      organizeEnabled={runtime.enabled}
      onSetOrganizeEnabled={enabled => { runtime.setEnabled(enabled) }}
    />
  )
}

function OrganizeStandalonePage(props: OrganizeViewInjected): ReactNode {
  const runtime = useOrganizeRuntime(props.context)
  const zh = props.t('language') === 'zh'
  return (
    <div className="dshOrgStandalone" data-dsh-organize-frame="page">
      <div className="dshOrgStandaloneScroll">
        <div className="dshOrgStandaloneFrame" data-frame="page">
          <header className="dshOrgStandaloneHeader" data-window-drag="">
            <h1>{organizeTitle(zh)}</h1>
            <p className="dshOrgStandaloneSub">{organizeDescription(zh)}</p>
          </header>
          <OrganizePanel
            context={props.context}
            betaBundles={props.betaBundles}
            includeDesktopItems={props.includeDesktopItems ?? true}
            renderItemArtwork={props.renderItemArtwork}
            zh={zh}
            organizeDescriptionText={organizeDescription(zh)}
            organizeEnabled={runtime.enabled}
            onSetOrganizeEnabled={enabled => { runtime.setEnabled(enabled) }}
          />
        </div>
      </div>
    </div>
  )
}

function OrganizeConversationView(props: OrganizeViewInjected): ReactNode {
  const runtime = useOrganizeRuntime(props.context)
  const zh = props.t('language') === 'zh'
  return (
    <div className="dshOrgStandalone" data-dsh-organize-frame="view">
      <div className="dshOrgStandaloneScroll">
        <div className="dshOrgStandaloneFrame" data-frame="view">
          <OrganizePanel
            context={props.context}
            betaBundles={props.betaBundles}
            includeDesktopItems={props.includeDesktopItems ?? true}
            renderItemArtwork={props.renderItemArtwork}
            zh={zh}
            organizeDescriptionText={organizeDescription(zh)}
            organizeEnabled={runtime.enabled}
            onSetOrganizeEnabled={enabled => { runtime.setEnabled(enabled) }}
          />
        </div>
      </div>
    </div>
  )
}

function switchToOrganizeTab(): boolean {
  const tabButton = document.querySelector<HTMLButtonElement>(`button[role="tab"][id$="-${ORGANIZE_TAB_ID}"]`)
  if (tabButton) {
    tabButton.click()
    return true
  }
  const backButton = document.querySelector<HTMLButtonElement>(`[data-plugin-item-detail="${ORGANIZE_ITEM_ID}"] [data-window-drag] > button`)
  if (!backButton) return false
  backButton.click()
  requestAnimationFrame(() => {
    document.querySelector<HTMLButtonElement>(`button[role="tab"][id$="-${ORGANIZE_TAB_ID}"]`)?.click()
  })
  return true
}

/** Display placement switches matching Tokens Anywhere's left-sidebar and conversation-view options. */
export function OrganizeDisplayOptions({ context, zh, disabled = false }: {
  readonly context: OrganizeClientContext
  readonly zh: boolean
  readonly disabled?: boolean
}): ReactNode {
  const runtime = useOrganizeRuntime(context)
  const t = (cn: string, en: string): string => (zh ? cn : en)
  return (
    <div className="dshOrgToggleRows" data-organize-placement>
      <div className="dshOrgToggleRow">
        <div className="dshOrgToggleCopy">
          <span className="dshOrgToggleLabel">{t('在左侧边栏显示', 'Show in the left sidebar')}</span>
          <span className="dshOrgToggleDesc">
            {t('左侧边栏加一个插件整理入口，点开直接进入这个页面。', 'Adds a Plugin Organize entry to the left sidebar that opens this page.')}
          </span>
        </div>
        <Switch
          label={t('在左侧边栏显示', 'Show in the left sidebar')}
          checked={runtime.placement.sidebar}
          disabled={disabled}
          onChange={sidebar => { runtime.setPlacement({ sidebar }) }}
        />
      </div>
      <div className="dshOrgToggleRow">
        <div className="dshOrgToggleCopy">
          <span className="dshOrgToggleLabel">{t('在会话区显示', 'Show in conversations')}</span>
          <span className="dshOrgToggleDesc">
            {t('会话的视图标签里加一个插件整理，不离开会话就能分类和开关插件。', 'Adds a Plugin Organize tab beside each conversation, to organize and toggle plugins without leaving it.')}
          </span>
        </div>
        <Switch
          label={t('在会话区显示', 'Show in conversations')}
          checked={runtime.placement.conversation}
          disabled={disabled}
          onChange={conversation => { runtime.setPlacement({ conversation }) }}
        />
      </div>
    </div>
  )
}

/** Inline card actions rendered on the Installed overview right under Computer Use (Next), plus official-aligned detail page body. */
export function OrganizeControls({ context, zh, mode = 'overview' }: {
  readonly context: OrganizeClientContext
  readonly zh: boolean
  readonly mode?: 'overview' | 'actions' | 'page'
}): ReactNode {
  const runtime = useOrganizeRuntime(context)
  const [notice, setNotice] = useState('')
  const t = (cn: string, en: string): string => (zh ? cn : en)

  const openOrganizeTab = (): void => {
    if (!switchToOrganizeTab()) {
      setNotice(t('“整理”标签页尚未就绪，请先开启插件后重试。', 'Organize tab is not ready yet. Enable the plugin and try again.'))
    }
  }

  if (mode !== 'page') {
    return (
      <div className="dshNextPluginDetail" data-next-dsh-organize>
        <div className="dshNextPluginActions">
          <Button variant="outline" size="sm" disabled={!runtime.enabled} onClick={openOrganizeTab}>
            {t('打开整理', 'Open Organize')}
          </Button>
          <Switch
            label={t('启用插件整理', 'Enable Plugin Organize')}
            checked={runtime.enabled}
            onChange={enabled => { runtime.setEnabled(enabled) }}
          />
        </div>
        {notice ? <Toast text={notice} onDone={() => { setNotice('') }} /> : null}
      </div>
    )
  }

  const tabComponentTitle = t('“整理”分类标签页', 'Organize tab')
  return (
    <div className="dshOrgDetailSections" data-next-dsh-organize>
      <figure className="dshOrgDetailFigure" data-plugin-detail-doc>
        <OrganizeDetailIllustration zh={zh} />
      </figure>

      <section className="dshOrgDetailSection" data-plugin-display>
        <OrganizeDisplayOptions context={context} zh={zh} disabled={!runtime.enabled} />
      </section>

      <section className="dshNextComponentSection" data-plugin-rows>
        <div className="dshNextComponentSectionHead">
          <h4 className="dshNextComponentSectionTitle">{t('包含的组件', 'Components')}</h4>
          <span className="dshNextComponentSectionCount">
            {runtime.enabled
              ? t('共 1 个 · 1 运行中', '1 total · 1 running')
              : t('共 1 个 · 1 已停用', '1 total · 1 off')}
          </span>
        </div>
        <ul className="dshNextComponentRows">
          <li
            className="dshNextComponentRow"
            data-plugin-row={ORGANIZE_TAB_ID}
            {...(runtime.enabled ? {} : { 'data-state': 'off' })}
          >
            <div className="dshNextComponentRowLine">
              <span className="dshNextComponentRowIcon" aria-hidden="true">
                <OrganizePluginArtwork size={30} />
              </span>
              <div className="dshNextComponentRowMain">
                <span className="dshNextComponentRowId">{tabComponentTitle}</span>
                <span className="dshNextComponentRowModule">
                  {t(
                    '在插件页扩展“整理”标签页，提供左侧状态筛选/拖拽列表与右侧可折叠自定义分类工作区。',
                    'Adds an Organize tab to Plugins with a filterable draggable plugin column and collapsible custom categories.',
                  )}
                </span>
                <code className="dshNextComponentRowModule">plugins.tab</code>
                <code className="dshNextComponentRowModule">{ORGANIZE_PACKAGE_NAME}</code>
              </div>
              <span className="dshNextComponentRowState">
                <StateDot state={runtime.enabled ? 'done' : 'idle'} />
                {runtime.enabled ? t('运行中', 'Running') : t('已停用', 'Off')}
              </span>
            </div>
          </li>
        </ul>
      </section>

      <section className="dshOrgDetailSection" data-plugin-source>
        <h4 className="dshOrgDetailSectionTitle">{t('来源信息', 'Source')}</h4>
        <dl className="dshOrgFacts">
          <div>
            <dt>{t('代码来源', 'Code source')}</dt>
            <dd>{t('内置', 'Built in')}</dd>
          </div>
          <div>
            <dt>{t('当前版本', 'Current version')}</dt>
            <dd>0.1.0</dd>
          </div>
        </dl>
      </section>

      {notice ? <Toast text={notice} onDone={() => { setNotice('') }} /> : null}
    </div>
  )
}

function OrganizeItemDetail({ context, t, view }: PropsRuntime<'plugins.item'> & {
  readonly t: (key: string) => string
  readonly context: OrganizeClientContext
}): ReactNode {
  const zh = t('language') === 'zh'
  if (view === 'summary') return organizeDescription(zh)
  return <OrganizeControls context={context} zh={zh} mode="page" />
}

function OrganizeDetailActions({ context, t, subject }: PropsRuntime<'plugins.detail.actions'> & {
  readonly t: (key: string) => string
  readonly context: OrganizeClientContext
}): ReactNode {
  if (subject.kind !== 'item' || subject.id !== ORGANIZE_ITEM_ID) return null
  return <OrganizeControls context={context} zh={t('language') === 'zh'} mode="actions" />
}
