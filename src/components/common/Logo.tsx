import React, { useId } from 'react'

export interface LogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  showText?: boolean
}

/**
 * Official SelfEdge brand mark and wordmark.
 * Reusable across all future application pages.
 */
export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  className = '',
  showText = true,
}) => {
  const gradientId = useId()

  return (
    <span className={`selfedge-logo selfedge-logo--${size} ${className}`.trim()}>
      <svg
        className="selfedge-logo__mark"
        viewBox="0 0 48 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="2" y1="34" x2="44" y2="4" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E9A900" />
            <stop offset="55%" stopColor="#FFC928" />
            <stop offset="100%" stopColor="#FFE066" />
          </linearGradient>
        </defs>
        {/* Subtle rising base curve beneath the arrow */}
        <path
          d="M3 32.5C14.5 31.8 25.5 29.8 39 24.5"
          stroke={`url(#${gradientId})`}
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.9"
        />
        {/* Rising edge zig-zag arrow */}
        <path
          d="M5 27.5L17.2 15.2L24.5 22.1L40.8 5.8"
          stroke={`url(#${gradientId})`}
          strokeWidth="5.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Rounded chevron arrowhead */}
        <path
          d="M30.2 5.2H41.4V16.4"
          stroke={`url(#${gradientId})`}
          strokeWidth="5.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className="selfedge-logo__text">
          <span className="selfedge-logo__self">Self</span>
          <span className="selfedge-logo__edge">Edge</span>
        </span>
      )}
    </span>
  )
}
