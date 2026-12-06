/** Artwork helpers for dsh-organize, reusing official plugin artwork primitives. */
import { useState, type ReactNode } from 'react'
import {
  IconDragDotsFillRegular,
  PluginArtworkDefault,
  PluginArtworkLoop,
  PluginArtworkSearch,
  PluginArtworkSubagent,
  PluginArtworkTerminal,
  type IconProps,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { COMPUTER_USE_ITEM_ID, ORGANIZE_ITEM_ID, ORGANIZE_PACKAGE_NAME, type OrganizePluginEntry } from './store.ts'

export type CustomItemArtworkRenderer = (rawId: string, size: number) => ReactNode | undefined

function resolveOfficialItemArtwork(id: string): (props: IconProps) => ReactNode {
  switch (id) {
    case 'shell': return PluginArtworkTerminal
    case 'agent-loop': return PluginArtworkLoop
    case 'subagent': return PluginArtworkSubagent
    case 'web-search': return PluginArtworkSearch
    default: return PluginArtworkDefault
  }
}

/** Gradient organize glyph matching the official 36-viewBox plugin artwork language. */
export function OrganizePluginArtwork({ size = 36 }: { readonly size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <g stroke="url(#dsh-org-grad)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <rect x="7" y="7" width="9" height="9" rx="2.5" fill="url(#dsh-org-grad)" fillOpacity="0.18" />
        <rect x="20" y="7" width="9" height="9" rx="2.5" />
        <rect x="7" y="20" width="9" height="9" rx="2.5" />
        <rect x="20" y="20" width="9" height="9" rx="2.5" fill="url(#dsh-org-grad)" fillOpacity="0.18" />
      </g>
      <defs>
        <linearGradient id="dsh-org-grad" x1="7" y1="7" x2="29" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#54ECE7" />
          <stop offset="1" stopColor="#658EFF" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/** Gradient Computer Use glyph matching DSH Desktop's Computer Use (Next) artwork. */
export function ComputerUsePluginArtwork({ size = 36 }: { readonly size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <g stroke="url(#dsh-org-cua-grad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.9 7.93L15.73 11.01" />
        <path d="M24.29 10.4L22.02 12.66" />
        <path d="M8.03 14.77L11.14 15.6" />
        <path d="M10.53 24.15L12.79 21.89" />
        <path
          d="M17.38 17.23L28.01 20.53L22.74 22.7L20.61 27.86Z"
          fill="url(#dsh-org-cua-grad)"
          fillOpacity="0.2"
        />
      </g>
      <defs>
        <linearGradient id="dsh-org-cua-grad" x1="8" y1="8" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#54ECE7" />
          <stop offset="1" stopColor="#658EFF" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/** Monochrome 16x16 sidebar glyph matching the official left-sidebar navigation icon style. */
export function OrganizeSidebarGlyph({ size = 16 }: { readonly size?: number; readonly active?: boolean }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.25" y="2.25" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.25" />
      <rect x="9" y="2.25" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.25" />
      <rect x="2.25" y="9" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.25" />
      <rect x="9" y="9" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  )
}

/** Prefer the official 0.2.3+ IconDragDotsFillRegular and fall back to an inline 6-dot SVG on DSH 0.2.2-rc.x. */
export function DragGripIcon({ size = 12 }: { readonly size?: number }): ReactNode {
  const NativeDragGrip = IconDragDotsFillRegular as ((props: IconProps) => ReactNode) | undefined
  if (NativeDragGrip) return <NativeDragGrip size={size} />
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <circle cx="4" cy="2.5" r="1" />
      <circle cx="8" cy="2.5" r="1" />
      <circle cx="4" cy="6" r="1" />
      <circle cx="8" cy="6" r="1" />
      <circle cx="4" cy="9.5" r="1" />
      <circle cx="8" cy="9.5" r="1" />
    </svg>
  )
}

/** Render a plugin entry's icon, preferring manifest icons and falling back to official plugin artwork. */
export function PluginEntryArtwork({ entry, size = 28, renderItemArtwork }: {
  readonly entry: OrganizePluginEntry
  readonly size?: number
  readonly renderItemArtwork?: CustomItemArtworkRenderer | undefined
}): ReactNode {
  const [failedSrc, setFailedSrc] = useState<string>()
  if (entry.kind === 'item') {
    const custom = renderItemArtwork?.(entry.rawId, size)
    if (custom !== undefined) return custom
    if (entry.rawId === ORGANIZE_ITEM_ID) return <OrganizePluginArtwork size={size} />
    if (entry.rawId === COMPUTER_USE_ITEM_ID) return <ComputerUsePluginArtwork size={size} />
    const BuiltinArtwork = resolveOfficialItemArtwork(entry.rawId)
    return <BuiltinArtwork size={size} />
  }
  if (entry.icon && entry.icon !== failedSrc) {
    return (
      <img
        className="dshOrgIconImg"
        src={entry.icon}
        width={size}
        height={size}
        alt=""
        draggable={false}
        onError={() => { setFailedSrc(entry.icon) }}
      />
    )
  }
  if (entry.rawId === ORGANIZE_PACKAGE_NAME) return <OrganizePluginArtwork size={size} />
  return <PluginArtworkDefault size={size} />
}

/** Detail-page overview illustration matching the official DSH 960x450 plugin preview card style. */
export function OrganizeDetailIllustration({ zh }: { readonly zh: boolean }): ReactNode {
  const title = zh ? '自定义分类，轻松整理海量插件' : 'Organize plugins into custom categories'
  const subtitle = zh
    ? '在插件页新增“整理”标签页，支持状态筛选、拖拽归类与自定义折叠分组'
    : 'Adds an Organize tab to Plugins with status filters, drag-and-drop, and collapsible categories'
  const footer = zh
    ? '支持鼠标左键拖拽或下拉菜单归类，同一插件可重复分组；左侧按未分类、已分类、未启用排列'
    : 'Drag or use the menu to assign plugins across multiple categories; left list sorts Uncategorized, Categorized, Disabled'

  return (
    <svg
      className="dshOrgDetailIllustration"
      xmlns="http://www.w3.org/2000/svg"
      width="640"
      height="300"
      viewBox="0 0 960 450"
      role="img"
      aria-label={title}
    >
      <rect width="960" height="450" rx="15" fill="#F5F6FC" />
      <g fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif">
        <text x="48" y="65" fontSize="31" fontWeight="600" fill="#202B49">{title}</text>
        <text x="48" y="99" fontSize="17" fill="#7A859E">{subtitle}</text>

        {/* Left card: VS Code-style plugin list */}
        <rect x="48" y="144" width="256" height="216" rx="18" fill="#E9ECF5" />
        <rect x="48" y="138" width="256" height="216" rx="18" fill="#FFFFFF" stroke="#DFE4EF" strokeWidth="1.5" />
        <text x="70" y="170" fontSize="15" fontWeight="600" fill="#7A859E">{zh ? '插件列表' : 'Plugins'}</text>

        {/* Segmented filter bar */}
        <rect x="70" y="182" width="212" height="28" rx="8" fill="#F5F6FC" />
        <rect x="73" y="185" width="66" height="22" rx="6" fill="#EEF1FF" stroke="#D7E0FF" strokeWidth="1" />
        <text x="106" y="200" textAnchor="middle" fontSize="12" fontWeight="600" fill="#4D6BFE">{zh ? '全部' : 'All'}</text>
        <text x="176" y="200" textAnchor="middle" fontSize="12" fill="#7A859E">{zh ? '已启用' : 'On'}</text>
        <text x="246" y="200" textAnchor="middle" fontSize="12" fill="#7A859E">{zh ? '已停用' : 'Off'}</text>

        {/* Plugin rows */}
        <g>
          <rect x="70" y="222" width="212" height="36" rx="9" fill="#EEF1FF" stroke="#D7E0FF" strokeWidth="1" />
          <rect x="80" y="229" width="22" height="22" rx="6" fill="#4D6BFE" fillOpacity="0.16" />
          <circle cx="91" cy="240" r="4.5" fill="#4D6BFE" />
          <circle cx="112" cy="240" r="3" fill="#2BB673" />
          <text x="122" y="245" fontSize="14" fontWeight="500" fill="#202B49">{zh ? '远程控制' : 'Remote Control'}</text>
          <path d="M266 238l4 4 4-4" fill="none" stroke="#6374AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

          <rect x="70" y="265" width="212" height="34" rx="9" fill="#F8F9FD" />
          <rect x="80" y="271" width="22" height="22" rx="6" fill="#2EC4B6" fillOpacity="0.18" />
          <rect x="87" y="278" width="8" height="8" rx="2" fill="#2EC4B6" />
          <circle cx="112" cy="282" r="3" fill="#2BB673" />
          <text x="122" y="287" fontSize="14" fill="#38425A">{zh ? 'OAR 子智能体' : 'OAR Subagent'}</text>
          <path d="M266 280l4 4 4-4" fill="none" stroke="#AAB5D1" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

          <rect x="70" y="306" width="212" height="34" rx="9" fill="#F8F9FD" />
          <rect x="80" y="312" width="22" height="22" rx="6" fill="#7B61FF" fillOpacity="0.16" />
          <circle cx="91" cy="323" r="4" fill="#7B61FF" />
          <circle cx="112" cy="323" r="3" fill="#AAB5D1" />
          <text x="122" y="328" fontSize="14" fill="#7A859E">{zh ? 'IM 即时通讯' : 'IM Messaging'}</text>
          <path d="M266 321l4 4 4-4" fill="none" stroke="#AAB5D1" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* Center drag / assign arrow */}
        <g fill="none" stroke="#AAB5D1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M320 247h160m-7-6 7 6-7 6" />
        </g>
        <rect x="338" y="224" width="124" height="46" rx="23" fill="#4D6BFE" />
        <text x="400" y="253" textAnchor="middle" fontSize="17" fontWeight="600" fill="#FFFFFF">
          {zh ? '拖拽 / 归类' : 'Drag & Group'}
        </text>

        {/* Right card: Collapsible category list */}
        <rect x="496" y="144" width="416" height="216" rx="18" fill="#E9ECF5" />
        <rect x="496" y="138" width="416" height="216" rx="18" fill="#FFFFFF" stroke="#DFE4EF" strokeWidth="1.5" />
        <text x="518" y="170" fontSize="17" fontWeight="600" fill="#202B49">{zh ? '整理 · 我的分类' : 'Organize · Categories'}</text>
        <rect x="806" y="151" width="84" height="26" rx="8" fill="#4D6BFE" />
        <text x="848" y="168" textAnchor="middle" fontSize="12" fontWeight="600" fill="#FFFFFF">{zh ? '+ 新建类别' : '+ New'}</text>

        {/* Expanded category 1: Next Presets */}
        <rect x="516" y="187" width="374" height="86" rx="11" fill="#F8F9FD" stroke="#E2E7F4" strokeWidth="1.2" />
        <path d="M528 201l4 4 4-4" fill="none" stroke="#6374AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="546" y="207" fontSize="13.5" fontWeight="600" fill="#202B49">{zh ? 'next 预设' : 'Next Presets'}</text>
        <rect x={zh ? 614 : 636} y="194" width="22" height="17" rx="8.5" fill="#EEF1FF" />
        <text x={zh ? 625 : 647} y="206" textAnchor="middle" fontSize="11" fontWeight="600" fill="#4D6BFE">3</text>
        <line x1="517" y1="218" x2="889" y2="218" stroke="#E8ECF7" strokeWidth="1" />

        {/* Row 1 inside Desktop Presets */}
        <rect x="528" y="224" width="18" height="18" rx="5" fill="#4D6BFE" fillOpacity="0.16" />
        <circle cx="537" cy="233" r="3.5" fill="#4D6BFE" />
        <circle cx="555" cy="233" r="2.6" fill="#2BB673" />
        <text x="564" y="237" fontSize="12.5" fontWeight="500" fill="#202B49">{zh ? '远程控制' : 'Remote Control'}</text>
        <rect x="846" y="226" width="28" height="14" rx="7" fill="#4D6BFE" />
        <circle cx="867" cy="233" r="5" fill="#FFFFFF" />

        {/* Row 2 inside Desktop Presets */}
        <rect x="528" y="248" width="18" height="18" rx="5" fill="#38BDF8" fillOpacity="0.2" />
        <rect x="533" y="253" width="8" height="8" rx="2" fill="#38BDF8" />
        <circle cx="555" cy="257" r="2.6" fill="#2BB673" />
        <text x="564" y="261" fontSize="12.5" fontWeight="500" fill="#202B49">{zh ? 'Computer Use（Next）' : 'Computer Use (Next)'}</text>
        <rect x="846" y="250" width="28" height="14" rx="7" fill="#4D6BFE" />
        <circle cx="867" cy="257" r="5" fill="#FFFFFF" />

        {/* Collapsed category 2: Beta Plugins */}
        <rect x="516" y="281" width="374" height="28" rx="9" fill="#F8F9FD" stroke="#E2E7F4" strokeWidth="1.2" />
        <path d="M530 291l4 4-4 4" fill="none" stroke="#7A859E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="546" y="299" fontSize="13" fontWeight="500" fill="#202B49">{zh ? 'Beta 插件' : 'Beta Plugins'}</text>
        <rect x={zh ? 610 : 632} y="287" width="22" height="16" rx="8" fill="#EEF1FF" />
        <text x={zh ? 621 : 643} y="299" textAnchor="middle" fontSize="11" fontWeight="600" fill="#7A859E">3</text>

        {/* Highlighted drop target category 3: Custom category */}
        <rect x="516" y="316" width="374" height="28" rx="9" fill="#EEF1FF" stroke="#4D6BFE" strokeWidth="1.4" strokeDasharray="5 3" />
        <path d="M530 326l4 4-4 4" fill="none" stroke="#4D6BFE" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <text x="546" y="334" fontSize="13" fontWeight="600" fill="#4D6BFE">{zh ? '常用工具' : 'Favorites'}</text>
        <text x="876" y="334" textAnchor="end" fontSize="11.5" fontWeight="500" fill="#4D6BFE">
          {zh ? '松开即可归入此类别' : 'Drop here to assign'}
        </text>

        {/* Bottom caption */}
        <circle cx="55" cy="398" r="4" fill="#4D6BFE" />
        <text x="70" y="404" fontSize="15.5" fill="#7A859E">{footer}</text>
      </g>
    </svg>
  )
}
