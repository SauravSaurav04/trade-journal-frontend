import React, { useCallback, useEffect, useState } from 'react'
import { ROUTE_PATHS } from '../../utils/authRoute.ts'
import {
  DEFAULT_SIDEBAR_STATE,
  getSidebarToggleMeta,
  isSidebarExpanded,
  shouldHandleSpaLinkClick,
  toggleSidebarPinned,
  type SidebarState,
} from '../../utils/sidebarState.ts'
import { useOptionalWorkspaceSidebar } from '../../hooks/useWorkspaceSidebar.ts'
import { Logo } from '../common/Logo.tsx'

export type AppWorkspaceRoute = 'dashboard' | 'trades' | 'journal' | 'add-trade'

export interface DashboardSidebarProps {
  isMobileOpen: boolean
  onCloseMobile: () => void
  activeRoute?: AppWorkspaceRoute
  onNavigate?: (route: AppWorkspaceRoute) => void
}

interface NavItem {
  id:
    | 'dashboard'
    | 'trades'
    | 'journal'
    | 'add-trade'
    | 'analytics'
    | 'ai-mentor'
    | 'reports'
    | 'settings'
  label: string
  enabled: boolean
  route?: AppWorkspaceRoute
}

const SIDEBAR_ITEMS: readonly NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', enabled: true, route: 'dashboard' },
  { id: 'trades', label: 'Trades', enabled: true, route: 'trades' },
  { id: 'journal', label: 'Journal', enabled: true, route: 'journal' },
  { id: 'add-trade', label: 'Add Trade', enabled: true, route: 'add-trade' },
  { id: 'analytics', label: 'Analytics', enabled: false },
  { id: 'ai-mentor', label: 'AI Mentor', enabled: false },
  { id: 'reports', label: 'Reports', enabled: false },
  { id: 'settings', label: 'Settings', enabled: false },
] as const

function renderNavIcon(id: NavItem['id']): React.ReactNode {
  switch (id) {
    case 'dashboard':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.6" />
          <rect x="14" y="3" width="7" height="7" rx="1.6" />
          <rect x="3" y="14" width="7" height="7" rx="1.6" />
          <rect x="14" y="14" width="7" height="7" rx="1.6" />
        </svg>
      )
    case 'trades':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 10h13l-3.5-3.5" />
          <path d="M17 14H4l3.5 3.5" />
        </svg>
      )
    case 'journal':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 1 2 18.5v-13z" />
          <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5a2.5 2.5 0 0 0 2.5-2.5v-13z" />
        </svg>
      )
    case 'add-trade':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </svg>
      )
    case 'analytics':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19V5" />
          <path d="M4 19h16" />
          <path d="M8 15l3.5-3.5 3 2.5 4.5-6" />
        </svg>
      )
    case 'ai-mentor':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
          <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
        </svg>
      )
    case 'reports':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
          <path d="M14 2v5h5" />
          <path d="M9 13h6" />
          <path d="M9 17h4" />
        </svg>
      )
    case 'settings':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.54V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-1.08-1.54 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.54-1H3a2 2 0 0 1 0-4h.09a1.7 1.7 0 0 0 1.54-1.08 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.54V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.54 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.54 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" />
        </svg>
      )
  }
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  isMobileOpen,
  onCloseMobile,
  activeRoute = 'dashboard',
  onNavigate,
}) => {
  const sharedSidebar = useOptionalWorkspaceSidebar()
  const [localState, setLocalState] = useState<SidebarState>(DEFAULT_SIDEBAR_STATE)

  const handleLocalTogglePinned = useCallback(() => {
    setLocalState((prev) => toggleSidebarPinned(prev))
  }, [])

  const isPinned = sharedSidebar ? sharedSidebar.isPinned : localState.isPinned
  const isExpanded = sharedSidebar
    ? sharedSidebar.isExpanded
    : isSidebarExpanded(localState)
  const togglePinned = sharedSidebar
    ? sharedSidebar.togglePinned
    : handleLocalTogglePinned

  const toggleMeta = getSidebarToggleMeta(isPinned)
  const sidebarStateName = isPinned ? 'pinned' : 'collapsed'

  useEffect(() => {
    if (!isMobileOpen) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMobileOpen, onCloseMobile])

  const handleNavClick = (targetRoute: AppWorkspaceRoute, isCurrent: boolean) => {
    if (!isCurrent && onNavigate) {
      onNavigate(targetRoute)
    }
    onCloseMobile()
  }

  const handleBrandClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!shouldHandleSpaLinkClick(event)) {
      return
    }
    event.preventDefault()
    if (onNavigate) {
      onNavigate('dashboard')
    }
    onCloseMobile()
  }

  const sidebarClasses = [
    'dash-sidebar',
    isExpanded ? 'dash-sidebar--expanded' : '',
    isPinned ? 'dash-sidebar--pinned' : '',
    isMobileOpen ? 'dash-sidebar--open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      {isMobileOpen && (
        <div
          className="dash-sidebar-backdrop"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}

      <div className="dash-sidebar-slot">
        <aside
          className={sidebarClasses}
          aria-label="Dashboard sidebar"
          data-sidebar-state={sidebarStateName}
        >
          <div className="dash-sidebar__brand">
            <a
              href={ROUTE_PATHS.dashboard}
              className="dash-sidebar__brand-link"
              aria-label="Go to Dashboard"
              title="Go to Dashboard"
              onClick={handleBrandClick}
            >
              <Logo size="md" />
            </a>
            <button
              type="button"
              className="dash-sidebar__close"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav className="dash-sidebar__nav" aria-label="Workspace navigation">
            <ul className="dash-sidebar__list">
              {SIDEBAR_ITEMS.map((item) => {
                const isCurrent = item.route === activeRoute
                return (
                  <li key={item.id}>
                    {item.enabled && item.route ? (
                      <button
                        type="button"
                        className={`dash-nav-item${isCurrent ? ' dash-nav-item--active' : ''}`}
                        aria-current={isCurrent ? 'page' : undefined}
                        aria-label={item.label}
                        title={isExpanded ? undefined : item.label}
                        onClick={() => handleNavClick(item.route!, isCurrent)}
                      >
                        <span className="dash-nav-item__icon">{renderNavIcon(item.id)}</span>
                        <span className="dash-nav-item__label">{item.label}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="dash-nav-item dash-nav-item--disabled"
                        disabled
                        aria-disabled="true"
                        aria-label={item.label}
                        title={`${item.label} will be available in an upcoming phase`}
                      >
                        <span className="dash-nav-item__icon">{renderNavIcon(item.id)}</span>
                        <span className="dash-nav-item__label">{item.label}</span>
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="dash-sidebar__footer">
            <p className="dash-sidebar__tagline">Know your edge. Trade with discipline.</p>
            <button
              type="button"
              className="dash-sidebar__toggle"
              aria-label={toggleMeta.ariaLabel}
              aria-expanded={isExpanded}
              aria-pressed={isPinned}
              title={toggleMeta.title}
              onClick={togglePinned}
            >
              <span className="dash-sidebar__toggle-icon" aria-hidden="true">
                {isPinned ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 5v14" />
                    <path d="M18 7l-5 5 5 5" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 5v14" />
                    <path d="M13 7l5 5-5 5" />
                  </svg>
                )}
              </span>
              <span className="dash-sidebar__toggle-label">{toggleMeta.visibleLabel}</span>
            </button>
          </div>
        </aside>
      </div>
    </>
  )
}
