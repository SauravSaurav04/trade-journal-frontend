export interface SidebarState {
  isPinned: boolean
}

export interface SidebarToggleMeta {
  ariaLabel: string
  title: string
  visibleLabel: string
}

export interface SpaLinkClickLike {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
}

export const DEFAULT_SIDEBAR_STATE: SidebarState = {
  isPinned: false,
}

export function isSidebarExpanded(state: SidebarState): boolean {
  return state.isPinned
}

export function toggleSidebarPinned(state: SidebarState): SidebarState {
  return {
    isPinned: !state.isPinned,
  }
}

export function getSidebarToggleMeta(isPinned: boolean): SidebarToggleMeta {
  if (isPinned) {
    return {
      ariaLabel: 'Collapse sidebar',
      title: 'Collapse sidebar',
      visibleLabel: 'Collapse',
    }
  }
  return {
    ariaLabel: 'Expand sidebar',
    title: 'Expand sidebar',
    visibleLabel: 'Pin sidebar',
  }
}

export function shouldHandleSpaLinkClick(event: SpaLinkClickLike): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}
