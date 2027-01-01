import React, { useEffect } from 'react'
import { Logo } from '../common/Logo.tsx'

export type AppWorkspaceRoute = 'dashboard' | 'trades' | 'journal'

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

  return (
    <>
      {isMobileOpen && (
        <div
          className="dash-sidebar-backdrop"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`dash-sidebar${isMobileOpen ? ' dash-sidebar--open' : ''}`}
        aria-label="Dashboard sidebar"
      >
        <div className="dash-sidebar__brand">
          <div className="dash-sidebar__logo" aria-label="SelfEdge">
            <Logo size="md" />
          </div>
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
                      onClick={() => {
                        if (!isCurrent && onNavigate) {
                          onNavigate(item.route!)
                        }
                        onCloseMobile()
                      }}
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
        </div>
      </aside>
    </>
  )
}
