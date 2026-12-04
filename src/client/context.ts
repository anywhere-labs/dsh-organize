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
      listBundles(): Promise<OrganizeRpcResult<BundleInfo[]>>
      listPlugins?(): Promise<OrganizeRpcResult<PluginInfo[]>>
      setBundleEnabled(name: string, enabled: boolean): Promise<OrganizeRpcResult<OrganizeChangeResult>>
      setPluginEnabled(entryId: any, enabled: boolean): Promise<OrganizeRpcResult<OrganizeChangeResult>>
    }
  }
  on(event: any, listener: () => void): () => void
  get?(key: string): unknown
}
