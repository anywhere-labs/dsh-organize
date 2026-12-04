/** Styles for the dsh-organize tab, styled exclusively with official --dsw-* design tokens. */
const STYLES = `
.dshOrgRoot {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
}

.dshOrgSplit {
  display: grid;
  grid-template-columns: var(--dsh-org-sidebar-width, 280px) 12px minmax(0, 1fr);
  gap: 0;
  align-items: stretch;
  min-height: 460px;
  height: min(680px, calc(100dvh - 208px));
}

.dshOrgSplitter {
  position: relative;
  width: 12px;
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  outline: none;
}

.dshOrgSplitter::after {
  content: '';
  position: absolute;
  top: 12px;
  bottom: 12px;
  left: 50%;
  width: 2px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: transparent;
  transition: background 140ms ease;
}

.dshOrgSplitter:hover::after,
.dshOrgSplitter:focus-visible::after,
.dshOrgSplitter[data-resizing="true"]::after {
  background: var(--dsw-alias-brand-primary);
}

.dshOrgSidebar,
.dshOrgWorkspace {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: transparent;
  overflow: hidden;
}

/* Left VS Code-inspired plugin column */
.dshOrgSidebarHead {
  display: grid;
  gap: 10px;
  padding: 12px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  flex: none;
}

.dshOrgSidebarTitleRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dshOrgSidebarTitle {
  margin: 0;
  font-size: 13px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dshOrgCount {
  font-size: 11.5px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgFilterControl {
  width: 100%;
}

.dshOrgPluginList {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  margin: 0;
  padding: 6px;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dshOrgPluginGroupLabel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 8px 4px;
  font-size: 11px;
  line-height: 15px;
  font-weight: 500;
  color: var(--dsw-alias-label-tertiary);
  user-select: none;
}

.dshOrgPluginGroupLabel:first-child {
  padding-top: 2px;
}

.dshOrgPluginGroupCount {
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.dshOrgPluginRow {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 7px 8px;
  border-radius: 10px;
  border: 0.5px solid transparent;
  cursor: grab;
  user-select: none;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}

.dshOrgPluginRow:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}

.dshOrgPluginRow:active {
  cursor: grabbing;
}

.dshOrgPluginRow[data-dragging="true"] {
  opacity: 0.45;
  border-color: var(--dsw-alias-brand-primary);
}

.dshOrgDragGrip {
  display: inline-flex;
  flex: none;
  align-items: center;
  color: var(--dsw-alias-label-tertiary);
  opacity: 0.55;
}

.dshOrgPluginRow:hover .dshOrgDragGrip {
  opacity: 0.95;
}

.dshOrgRowIcon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  background: transparent;
  overflow: hidden;
  transition: opacity 120ms ease, filter 120ms ease;
}

.dshOrgIconImg {
  display: block;
  object-fit: contain;
  border-radius: 4px;
}

.dshOrgRowMain {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 2px;
}

.dshOrgRowTitleLine {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dshOrgRowTitle {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dshOrgBadge {
  flex: none;
  height: 18px;
  padding: 0 6px;
  font-size: 10.5px;
  line-height: 1;
}

.dshOrgPluginRow[data-enabled="false"] .dshOrgRowIcon {
  opacity: 0.4;
  filter: grayscale(0.75);
}

.dshOrgPluginRow[data-enabled="false"] .dshOrgRowTitle {
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgPluginRow[data-enabled="false"] .dshOrgRowMeta {
  opacity: 0.65;
}

.dshOrgPluginRow[data-enabled="false"]:hover .dshOrgRowIcon {
  opacity: 0.7;
}

.dshOrgRowMeta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 11.5px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgRowMetaText {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dshOrgRowMenuBtn {
  flex: none;
  width: 26px;
  height: 26px;
  padding: 0;
}

/* Right workspace header */
.dshOrgWorkspaceHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
  flex: none;
}

.dshOrgWorkspaceTitleGroup {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dshOrgWorkspaceTitle {
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dshOrgWorkspaceActions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.dshOrgWorkspaceBody {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 14px;
}

.dshOrgAdjustHint {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 12px;
  border-radius: 8px;
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);
  font-size: 12px;
  line-height: 17px;
  color: var(--dsw-alias-label-secondary);
}

.dshOrgDangerBtn {
  color: var(--dsw-alias-status-error, #ef4444);
}

/* Collapsible category sections */
.dshOrgCategoryList {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 6px;
}

.dshOrgListSections {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dshOrgCategorySwitch {
  display: inline-flex;
  align-items: center;
}

.dshOrgListSection {
  position: relative;
  min-width: 0;
  border-radius: 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  background: transparent;
  transition: border-color 140ms ease, box-shadow 140ms ease, opacity 120ms ease;
}

.dshOrgListSection[data-selected="true"] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 70%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, transparent);
}

.dshOrgListSection[data-dragging="true"] {
  opacity: 0.45;
  border-color: var(--dsw-alias-brand-primary);
}

.dshOrgListSection[data-reorder-drop="before"]::before,
.dshOrgListSection[data-reorder-drop="after"]::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  height: 2px;
  border-radius: 999px;
  background: var(--dsw-alias-brand-primary);
  pointer-events: none;
  z-index: 2;
}

.dshOrgListSection[data-reorder-drop="before"]::before {
  top: -7px;
}

.dshOrgListSection[data-reorder-drop="after"]::after {
  bottom: -7px;
}

.dshOrgListSection[data-drop-ready="true"] {
  border-style: dashed;
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l3));
}

.dshOrgListSection[data-drop-active="true"] {
  border-style: solid;
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent);
}

.dshOrgListSectionHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 44px;
  box-sizing: border-box;
  padding: 8px 16px 8px 10px;
  background: transparent;
  user-select: none;
}

.dshOrgListSectionHead[data-draggable-head="true"] {
  cursor: grab;
  touch-action: none;
}

.dshOrgListSectionHead[data-draggable-head="true"]:active {
  cursor: grabbing;
}

.dshOrgSelectCheckbox {
  width: 15px;
  height: 15px;
  margin: 0 2px 0 0;
  flex: none;
  accent-color: var(--dsw-alias-brand-primary);
  cursor: pointer;
}

.dshOrgListSectionHead:hover .dshOrgSectionGrip,
.dshOrgCategoryItem:hover .dshOrgItemGrip {
  opacity: 0.95;
}

.dshOrgCategoryActions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
}

.dshOrgSectionName {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dshOrgSectionToggle {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 2px 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13.5px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.dshOrgSectionToggle:focus-visible,
.dshOrgItemOpenBtn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}

.dshOrgSectionItems {
  margin: 0;
  padding: 6px;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}

.dshOrgCategoryItem {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: transparent;
  user-select: none;
  transition: background 120ms ease, opacity 120ms ease;
}

.dshOrgCategoryItem[data-draggable-item="true"] {
  cursor: grab;
  touch-action: none;
}

.dshOrgCategoryItem[data-draggable-item="true"]:active {
  cursor: grabbing;
}

.dshOrgRoot[data-adjust-mode="true"] .dshOrgItemOpenBtn {
  cursor: grab;
}

.dshOrgDragGhost {
  position: fixed;
  z-index: 9999;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 280px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-bg-layer2, #1e1f23);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28);
  font-size: 12.5px;
  line-height: 18px;
}

.dshOrgDragGhostLabel {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dshOrgDragGhostHint {
  flex: none;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgCategoryItem[data-dragging="true"] {
  opacity: 0.4;
}

.dshOrgCategoryItem[data-reorder-drop="before"]::before,
.dshOrgCategoryItem[data-reorder-drop="after"]::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  height: 2px;
  border-radius: 999px;
  background: var(--dsw-alias-brand-primary);
  pointer-events: none;
  z-index: 2;
}

.dshOrgCategoryItem[data-reorder-drop="before"]::before {
  top: -3px;
}

.dshOrgCategoryItem[data-reorder-drop="after"]::after {
  bottom: -3px;
}

.dshOrgCategoryItem:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}

.dshOrgCategoryItem[data-enabled="false"] .dshOrgRowIcon {
  opacity: 0.4;
  filter: grayscale(0.75);
}

.dshOrgCategoryItem[data-enabled="false"] .dshOrgItemTitle {
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgCategoryItem[data-enabled="false"] .dshOrgItemDesc {
  opacity: 0.65;
}

.dshOrgCategoryItem[data-enabled="false"]:hover .dshOrgRowIcon {
  opacity: 0.7;
}

.dshOrgItemOpenBtn {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.dshOrgItemOpenBtn:disabled {
  cursor: default;
}

.dshOrgItemCopy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 2px;
}

.dshOrgItemTitleRow {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dshOrgItemTitle {
  font-size: 13.5px;
  line-height: 18px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dshOrgItemDesc {
  font-size: 12px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dshOrgItemActions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.dshOrgEmpty {
  margin: 0;
  padding: 20px 12px;
  text-align: center;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgModalForm {
  display: grid;
  gap: 12px;
}

/* Align dsh-organize detail page sections with official PluginManagerPage .detailSections and .facts. */
.dshOrgDetailSections {
  display: flex;
  flex-direction: column;
  gap: 32px;
  color: var(--dsw-alias-label-primary);
}

.dshOrgDetailFigure {
  margin: 0;
  border-block: 0.5px solid var(--dsw-alias-border-l1);
  padding: 12px 0;
}

.dshOrgDetailIllustration {
  display: block;
  width: auto;
  max-width: min(100%, 640px);
  max-height: 360px;
  height: auto;
  border-radius: var(--dsw-radius-sm, 6px);
}

.dshOrgDetailSections .dshNextComponentSection {
  margin-top: 0;
}

.dshOrgDetailSection {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dshOrgDetailSectionTitle {
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

/* Display option rows aligned with Tokens Anywhere / Desktop settings toggle rows. */
.dshOrgToggleRows {
  display: flex;
  flex-direction: column;
}

.dshOrgToggleRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-width: 0;
  padding: 16px 0;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}

.dshOrgToggleRow:first-child {
  padding-top: 4px;
}

.dshOrgToggleRow:last-child {
  border-bottom: 0;
}

.dshOrgToggleCopy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.dshOrgToggleLabel {
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
}

.dshOrgToggleDesc {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}

/* Standalone main-column page (opened from left sidebar) and conversation view frame. */
.dshOrgStandalone {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.dshOrgStandaloneScroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
}

.dshOrgStandaloneFrame {
  box-sizing: content-box;
  max-width: 960px;
  margin: 0 auto;
  padding: 0 clamp(24px, 4vw, 48px) 36px;
}

.dshOrgStandaloneFrame[data-frame="view"] {
  padding-top: 16px;
}

.dshOrgStandaloneHeader {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 28px 0 18px;
}

[data-platform='darwin'] .dshOrgStandaloneFrame[data-frame="page"] > .dshOrgStandaloneHeader {
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
}

.dshOrgStandaloneHeader h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
  color: var(--dsw-alias-label-primary);
}

.dshOrgStandaloneSub {
  margin: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.dshOrgStandaloneFrame[data-frame="page"] .dshOrgSplit {
  height: min(720px, calc(100dvh - 168px));
}

.dshOrgStandaloneFrame[data-frame="view"] .dshOrgSplit {
  height: min(720px, calc(100dvh - 116px));
}

.dshOrgFacts {
  margin: 0;
}

.dshOrgFacts > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  padding: 8px 2px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}

.dshOrgFacts > div:last-child {
  border-bottom: 0;
}

.dshOrgFacts dt {
  flex: none;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}

.dshOrgFacts dd {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
  text-align: end;
  overflow-wrap: anywhere;
}

.dshOrgFacts code {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-module-platform);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
}

/* Match Computer Use detail page icon replacement for the dsh-organize item detail header. */
[data-plugin-item-detail="dsh-organize"] > [data-window-drag] > div > span:first-child > svg {
  display: none;
}

[data-plugin-item-detail="dsh-organize"] > [data-window-drag] > div > span:first-child::before {
  content: '';
  width: 36px;
  height: 36px;
  background: no-repeat center / 36px 36px url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36' fill='none'%3E%3Cg stroke='url(%23g)' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='7' y='7' width='9' height='9' rx='2.5' fill='url(%23g)' fill-opacity='0.18'/%3E%3Crect x='20' y='7' width='9' height='9' rx='2.5'/%3E%3Crect x='7' y='20' width='9' height='9' rx='2.5'/%3E%3Crect x='20' y='20' width='9' height='9' rx='2.5' fill='url(%23g)' fill-opacity='0.18'/%3E%3C/g%3E%3Cdefs%3E%3ClinearGradient id='g' x1='7' y1='7' x2='29' y2='29' gradientUnits='userSpaceOnUse'%3E%3Cstop stop-color='%2354ECE7'/%3E%3Cstop offset='1' stop-color='%23658EFF'/%3E%3C/linearGradient%3E%3C/defs%3E%3C/svg%3E");
}

@media (max-width: 760px) {
  .dshOrgSplit {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    height: auto;
  }
  .dshOrgSplitter {
    display: none;
  }
  .dshOrgSidebar {
    max-height: 320px;
  }
}
`

export function installOrganizeStyles(pluginTag = '@agents-anywhere/dsh-organize'): () => void {
  if (typeof document === 'undefined') return () => {}
  const style = document.createElement('style')
  // DSH 0.2.2's loader claims untagged stylesheets for the next module; tag both plugin and pluginCss so it survives on 0.2.2 and 0.2.3.
  style.dataset.plugin = pluginTag
  style.dataset.pluginCss = `${pluginTag}/styles`
  style.textContent = STYLES
  document.head.append(style)
  return () => style.remove()
}
