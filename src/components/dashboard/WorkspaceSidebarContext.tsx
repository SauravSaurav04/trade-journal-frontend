import React, { useCallback, useMemo, useState } from 'react'
import {
  WorkspaceSidebarContext,
  type WorkspaceSidebarController,
} from '../../hooks/useWorkspaceSidebar.ts'
import {
  DEFAULT_SIDEBAR_STATE,
  isSidebarExpanded,
  toggleSidebarPinned,
  type SidebarState,
} from '../../utils/sidebarState.ts'

export interface WorkspaceSidebarProviderProps {
  children: React.ReactNode
  initialState?: SidebarState
}

/**
 * Shared workspace sidebar state provider so collapsed and pinned expanded
 * state behaves consistently across all authenticated workspace routes.
 */
export const WorkspaceSidebarProvider: React.FC<WorkspaceSidebarProviderProps> = ({
  children,
  initialState = DEFAULT_SIDEBAR_STATE,
}) => {
  const [state, setState] = useState<SidebarState>(initialState)

  const togglePinned = useCallback(() => {
    setState((prev) => toggleSidebarPinned(prev))
  }, [])

  const value = useMemo<WorkspaceSidebarController>(
    () => ({
      state,
      isPinned: state.isPinned,
      isExpanded: isSidebarExpanded(state),
      togglePinned,
    }),
    [state, togglePinned],
  )

  return (
    <WorkspaceSidebarContext.Provider value={value}>
      {children}
    </WorkspaceSidebarContext.Provider>
  )
}
