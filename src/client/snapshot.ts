/** Read the latest bundle snapshot from the official Plugins panel store when mounted. */
import type { BundleInfo } from '@deepseek-ai/dsh-api-remotes/client'
import type { OrganizeClientContext } from './context.ts'

export function readOfficialBundles(context: OrganizeClientContext): BundleInfo[] | undefined {
  try {
    const get = (context as unknown as { get?: (key: string) => unknown }).get
    if (typeof get !== 'function') return undefined
    const slots = get.call(context, 'slots') as {
      readonly _core?: {
        readonly entries?: (key: string) => readonly {
          readonly options?: { readonly id?: string; readonly key?: string }
          readonly inject?: () => {
            readonly hooks?: {
              readonly pluginManager?: {
                readonly getSnapshot?: () => {
                  readonly status?: string
                  readonly packages?: readonly BundleInfo[]
                }
              }
            }
          }
        }[]
      }
    } | undefined
    const mainEntries = slots?._core?.entries?.('main')
    const overlayEntries = slots?._core?.entries?.('shell.overlay')
    const entry = mainEntries?.find(item => item.options?.key === 'plugins')
      ?? overlayEntries?.find(item => item.options?.id === 'plugin-manager.refresh-toast')
    const snapshot = entry?.inject?.()?.hooks?.pluginManager?.getSnapshot?.()
    if ((snapshot?.status === 'ready' || snapshot?.status === 'error') && Array.isArray(snapshot.packages)) {
      return [...snapshot.packages]
    }
  } catch {
    // Fallback to direct RPC when the official plugin manager store is unavailable.
  }
  return undefined
}
