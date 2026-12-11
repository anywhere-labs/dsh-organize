/** Structural client context contract used by dsh-organize across standalone and Desktop hosts. */
import type { BundleInfo, PluginInfo } from '@deepseek-ai/dsh-api-remotes/client'

export interface OrganizeChangeResult {
  readonly application?: string
  readonly error?: { readonly diagnostic?: string }
}

export type OrganizeRpcResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly message: string } }

export interface OrganizeSlotRegistry {
  register(options: Record<string, unknown>, component: (props: any) => any): () => void
  inject?(name: string, callback: () => unknown): (() => void) | void
  entries?(name: string): readonly unknown[]
  subscribe?(name: string, listener: () => void): () => void
}

export interface OrganizeClientContext {
  readonly slots: OrganizeSlotRegistry
  readonly layout?: {
    selectPanel?(id: any): void
  }
  readonly locale: {
    bind(namespace: string): (key: string) => string
    resolveText(text: any): string
  }
  readonly remote: {
    $on(event: any, listener: () => void): () => void
    readonly pluginManager: {
      listBundles(options?: Record<string, unknown>): Promise<OrganizeRpcResult<BundleInfo[]>>
      listPlugins?(): Promise<OrganizeRpcResult<PluginInfo[]>>
      setBundleEnabled(name: string, enabled: boolean): Promise<OrganizeRpcResult<OrganizeChangeResult>>
      setPluginEnabled(entryId: any, enabled: boolean): Promise<OrganizeRpcResult<OrganizeChangeResult>>
    }
  }
  on(event: any, listener: () => void): () => void
  get?(key: string): unknown
}

const listBundlesArity = new WeakMap<object, 0 | 1>()

/**
 * Call `remote.pluginManager.listBundles` across both DSH 0.2.x (strict 0-arg gateway)
 * and DSH 0.3.x+ (strict 1-arg `ListBundlesOptions` gateway).
 */
export async function listBundlesCompat(
  pluginManager: OrganizeClientContext['remote']['pluginManager'] | undefined,
): Promise<OrganizeRpcResult<BundleInfo[]> | undefined> {
  const fn = pluginManager?.listBundles as ((...args: unknown[]) => Promise<OrganizeRpcResult<BundleInfo[]>>) | undefined
  if (typeof fn !== 'function' || !pluginManager) return undefined
  const preferred = listBundlesArity.get(pluginManager) ?? 1
  try {
    return preferred === 1 ? await fn.call(pluginManager, {}) : await fn.call(pluginManager)
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (preferred === 1 && /expected 0 (?:business )?argument/i.test(message)) {
      listBundlesArity.set(pluginManager, 0)
      return await fn.call(pluginManager)
    }
    if (preferred === 0 && /expected 1 (?:business )?argument/i.test(message)) {
      listBundlesArity.set(pluginManager, 1)
      return await fn.call(pluginManager, {})
    }
    throw error
  }
}
