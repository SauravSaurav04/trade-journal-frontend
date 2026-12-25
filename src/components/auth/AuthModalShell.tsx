import React, { useEffect, useId, useRef } from 'react'
import type { AuthNotice } from '../../types/auth.ts'
import { Logo } from '../common/Logo.tsx'
import { GoogleIcon } from './GoogleIcon.tsx'

export interface AuthModalShellProps {
  title: string
  subtitle: string
  notice?: AuthNotice | null
  onClose: () => void
  onGoogleClick: () => void
  googleDisabled?: boolean
  footerPrompt: string
  footerActionLabel: string
  onFooterAction: () => void
  footerActionHref: string
  children: React.ReactNode
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export const AuthModalShell: React.FC<AuthModalShellProps> = ({
  title,
  subtitle,
  notice,
  onClose,
  onGoogleClick,
  googleDisabled = false,
  footerPrompt,
  footerActionLabel,
  onFooterAction,
  footerActionHref,
  children,
}) => {
  const titleId = useId()
  const subtitleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusFirstField = () => {
      const dialog = dialogRef.current
      if (!dialog) {
        return
      }
      const firstInput = dialog.querySelector<HTMLElement>('input:not([disabled])')
      if (firstInput) {
        firstInput.focus({ preventScroll: true })
        return
      }
      dialog.focus({ preventScroll: true })
    }

    const frameId = window.requestAnimationFrame(focusFirstField)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        )
        if (focusable.length === 0) {
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        const active = document.activeElement

        if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && active === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus({ preventScroll: true })
    }
  }, [])

  const handleOverlayMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose()
    }
  }

  const handleFooterLinkClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    onFooterAction()
  }

  return (
    <div
      className="auth-overlay"
      role="presentation"
      onMouseDown={handleOverlayMouseDown}
    >
      <div
        ref={dialogRef}
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitleId}
        tabIndex={-1}
      >
        <button
          type="button"
          className="auth-modal__close"
          onClick={onClose}
          aria-label="Close authentication modal"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            width="20"
            height="20"
            aria-hidden="true"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <div className="auth-modal__header">
          <div className="auth-modal__logo-wrap">
            <Logo size="md" className="auth-modal__logo" />
          </div>
          <h1 id={titleId} className="auth-modal__title">
            {title}
          </h1>
          <p id={subtitleId} className="auth-modal__subtitle">
            {subtitle}
          </p>
        </div>

        {notice && (
          <div
            className={`auth-notice auth-notice--${notice.tone}`}
            role="status"
            aria-live="polite"
          >
            {notice.message}
          </div>
        )}

        {children}

        <div className="auth-divider" aria-hidden="true">
          <span className="auth-divider__line" />
          <span className="auth-divider__text">or</span>
          <span className="auth-divider__line" />
        </div>

        <button
          type="button"
          className="auth-google-btn"
          onClick={onGoogleClick}
          disabled={googleDisabled}
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        <p className="auth-modal__footer">
          <span className="auth-modal__footer-text">{footerPrompt}</span>{' '}
          <a
            href={footerActionHref}
            className="auth-modal__footer-link"
            onClick={handleFooterLinkClick}
          >
            {footerActionLabel}
          </a>
        </p>
      </div>
    </div>
  )
}
