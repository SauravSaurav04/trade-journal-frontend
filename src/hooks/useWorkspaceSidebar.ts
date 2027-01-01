import { createContext, useContext } from 'react'
import type { SidebarState } from '../utils/sidebarState.ts'

export interface WorkspaceSidebarController {
  state: SidebarState
  isPinned: boolean
  isExpanded: boolean
  togglePinned: () => void
}

export const WorkspaceSidebarContext =
  createContext<WorkspaceSidebarController | null>(null)

export function useOptionalWorkspaceSidebar(): WorkspaceSidebarController | null {
  return useContext(WorkspaceSidebarContext)
}

