/** Standalone DSH browser plugin entry for dsh-organize (`plugins.tab`, optional sidebar & conversation views). */
import { createElement, type ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'
import { listBundlesCompat, type OrganizeClientContext } from './context.ts'
import { OrganizePanel } from './OrganizePanel.tsx'
import {
  OrganizeDisplayOptions,
  organizeDescription,
  registerOrganizeEntries,
} from './desktop.tsx'
import { readOfficialBundles } from './snapshot.ts'
import { ORGANIZE_PACKAGE_NAME, ORGANIZE_TAB_ID } from './store.ts'
import { installOrganizeStyles } from './styles.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'dsh-organize': 'language' | 'tabTitle'
  }
}

const NS = 'dsh-organize'

export const inject = ['slots', 'locale', 'remote', 'remote.pluginManager']

function isStandaloneBundleActive(bundles: readonly BundleInfo[] | undefined): boolean | undefined {
  if (!bundles || bundles.length === 0) return undefined
  return bundles.some(pkg => pkg.name === ORGANIZE_PACKAGE_NAME && pkg.enabled)
}

function mountSlot(
  ctx: Context,
  slotName: 'plugins.tab' | 'plugins.bundle.config',
  register: () => () => void,
): () => void {
  let innerDispose: (() => void) | undefined
  let outerDispose: (() => void) | undefined
  if (typeof ctx.slots.inject === 'function') {
    const result = ctx.slots.inject(slotName, () => {
      innerDispose = register()
      return innerDispose
    })
    if (typeof result === 'function') outerDispose = result
  } else {
    innerDispose = register()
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

/** Contribute the "整理 / Organize" tab, optional sidebar/conversation entries, and display options when loaded standalone. */
export function apply(ctx: Context): void {
  const clientCtx = ctx as unknown as OrganizeClientContext
  ctx.effect(() => ctx.locale.register(NS, {
    zh: { language: 'zh', tabTitle: '整理' },
    en: { language: 'en', tabTitle: 'Organize' },
  }), 'dsh-organize: locale')
  const t = ctx.locale.bind(NS)

  ctx.effect(() => {
    let disposed = false
    let unmountSurface: (() => void) | undefined

    const mountSurface = (): void => {
      if (disposed || unmountSurface) return
      const disposeStyles = installOrganizeStyles(ORGANIZE_PACKAGE_NAME)
      const disposeTab = mountSlot(ctx, 'plugins.tab', () => ctx.slots.register({
        name: 'plugins.tab',
        id: ORGANIZE_TAB_ID,
        order: 50,
        locale: NS,
        label: () => t('tabTitle'),
        inject: () => ({ context: clientCtx }),
      }, StandaloneOrganizeTab))
      const disposeConfig = mountSlot(ctx, 'plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: ORGANIZE_PACKAGE_NAME,
        locale: NS,
        inject: () => ({ context: clientCtx }),
      }, StandaloneOrganizeConfig))
      const disposeEntries = registerOrganizeEntries(clientCtx, {
        betaBundles: [],
        localeNamespace: NS,
        includeDesktopItems: false,
        respectEnabled: false,
      })
      unmountSurface = () => {
        disposeEntries()
        disposeConfig()
        disposeTab()
        disposeStyles()
      }
    }

    const hideSurface = (): void => {
      if (!unmountSurface) return
      const dispose = unmountSurface
      unmountSurface = undefined
      dispose()
    }

    const syncFromBundles = (bundles: readonly BundleInfo[] | undefined): void => {
      if (disposed) return
      const active = isStandaloneBundleActive(bundles)
      if (active === false) {
        hideSurface()
      } else if (active === true) {
        mountSurface()
      }
    }

    const initial = isStandaloneBundleActive(readOfficialBundles(clientCtx))
    if (initial !== false) mountSurface()

    // Reconcile against Host pluginManager so uninstalling or disabling immediately removes the tab,
    // even when client-hmr did not drop the bundle or the Host awaits a restart.
    let requestSeq = 0
    const verifyActive = (): void => {
      const pluginManager = clientCtx.remote?.pluginManager
      if (typeof pluginManager?.listBundles !== 'function') return
      const seq = ++requestSeq
      void listBundlesCompat(pluginManager).then(result => {
        if (disposed || seq !== requestSeq || !result?.ok) return
        syncFromBundles(result.value)
      }).catch(() => {})
    }

    verifyActive()
    const disposers: (() => void)[] = []
    if (typeof clientCtx.remote?.$on === 'function') {
      disposers.push(clientCtx.remote.$on('plugin-manager/changed', verifyActive))
    }
    if (typeof clientCtx.on === 'function') {
      disposers.push(clientCtx.on('connection/reset', verifyActive))
    }

    return () => {
      disposed = true
      requestSeq += 1
      for (const dispose of disposers) dispose()
      hideSurface()
    }
  }, 'dsh-organize: standalone lifecycle')
}

function StandaloneOrganizeTab(
  props: PropsRuntime<'plugins.tab'> & PropsLocale<'dsh-organize'> & { readonly context: OrganizeClientContext },
): ReactNode {
  const zh = props.t('language') === 'zh'
  return createElement(OrganizePanel, {
    context: props.context,
    openPackage: props.openPackage,
    zh,
    betaBundles: [],
    includeDesktopItems: false,
    organizeDescriptionText: organizeDescription(zh),
    organizeEnabled: true,
  })
}

function StandaloneOrganizeConfig(
  props: PropsLocale<'dsh-organize'> & { readonly context: OrganizeClientContext },
): ReactNode {
  const zh = props.t('language') === 'zh'
  return createElement(OrganizeDisplayOptions, { context: props.context, zh })
}
