import React, { useEffect, useId, useRef } from 'react'

export interface TradeModalShellProps {
  title: string
  subtitle?: string
  headerBadges?: React.ReactNode
  footer?: React.ReactNode
  size?: 'md' | 'lg'
  closeDisabled?: boolean
  onClose: () => void
  children: React.ReactNode
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export const TradeModalShell: React.FC<TradeModalShellProps> = ({
  title,
  subtitle,
  headerBadges,
  footer,
  size = 'lg',
  closeDisabled = false,
  onClose,
  children,
}) => {
  const titleId = useId()
  const subtitleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const closeDisabledRef = useRef(closeDisabled)

  useEffect(() => {
    onCloseRef.current = onClose
    closeDisabledRef.current = closeDisabled
  }, [onClose, closeDisabled])

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const frameId = window.requestAnimationFrame(() => {
      dialogRef.current?.focus({ preventScroll: true })
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!closeDisabledRef.current) {
          event.preventDefault()
          onCloseRef.current()
        }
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
    if (!closeDisabled && event.target === event.currentTarget) {
      onClose()
    }
  }

  return (
    <div
      className="trades-modal-overlay"
      role="presentation"
      onMouseDown={handleOverlayMouseDown}
    >
      <div
        ref={dialogRef}
        className={`trades-modal trades-modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
      >
        <div className="trades-modal__header">
          <div className="trades-modal__heading">
            <div className="trades-modal__title-row">
              <h2 id={titleId} className="trades-modal__title">
                {title}
              </h2>
              {headerBadges && <div className="trades-modal__badges">{headerBadges}</div>}
            </div>
            {subtitle && (
              <p id={subtitleId} className="trades-modal__subtitle">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            className="trades-modal__close"
            disabled={closeDisabled}
            aria-label="Close dialog"
            onClick={onClose}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              width="18"
              height="18"
              aria-hidden="true"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="trades-modal__body">{children}</div>

        {footer && <div className="trades-modal__footer">{footer}</div>}
      </div>
    </div>
  )
}
