import React, { useState } from 'react'
import { Logo } from '../common/Logo.tsx'

export interface NavbarProps {
  onLoginClick?: () => void
  onNavigate?: (sectionId: string) => void
}

const NAV_ITEMS = [
  { id: 'home', label: 'Home', href: '#home', isActive: true },
  { id: 'features', label: 'Features', href: '#features', isActive: false },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works', isActive: false },
  { id: 'faq', label: 'FAQ', href: '#faq', isActive: false },
] as const

export const Navbar: React.FC<NavbarProps> = ({ onLoginClick, onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLinkClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    id: string,
  ) => {
    setMobileMenuOpen(false)

    if (id === 'home') {
      event.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      onNavigate?.(id)
      return
    }

    if (id === 'features') {
      event.preventDefault()
      const el = document.getElementById('features')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      onNavigate?.(id)
      return
    }

    // Keep How It Works and FAQ prepared without inventing unrequested sections
    event.preventDefault()
    onNavigate?.(id)
  }

  const handleLogin = (event: React.MouseEvent<HTMLAnchorElement>) => {
    setMobileMenuOpen(false)
    if (onLoginClick) {
      event.preventDefault()
      onLoginClick()
    }
  }

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <a
          href="#home"
          onClick={(e) => handleLinkClick(e, 'home')}
          aria-label="SelfEdge Home"
        >
          <Logo size="md" />
        </a>

        <nav className="navbar__nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`navbar__link${item.isActive ? ' navbar__link--active' : ''}`}
              aria-current={item.isActive ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, item.id)}
            >
              {item.label}
            </a>
          ))}
          <a href="#login" className="navbar__login" onClick={handleLogin}>
            Login
          </a>
        </nav>

        <button
          type="button"
          className="navbar__mobile-toggle"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-menu"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav id="mobile-nav-menu" className="navbar__mobile-menu" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`navbar__link${item.isActive ? ' navbar__link--active' : ''}`}
              aria-current={item.isActive ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, item.id)}
            >
              {item.label}
            </a>
          ))}
          <a href="#login" className="navbar__login" onClick={handleLogin}>
            Login
          </a>
        </nav>
      )}
    </header>
  )
}
