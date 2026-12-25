import React, { useState } from 'react'
import { AuthInput, type AuthInputProps } from './AuthInput.tsx'

export type PasswordInputProps = Omit<AuthInputProps, 'type' | 'icon' | 'trailingSlot'>

export const PasswordInput: React.FC<PasswordInputProps> = (props) => {
  const [visible, setVisible] = useState(false)

  const lockIcon = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="18"
      height="18"
    >
      <rect x="4" y="10.5" width="16" height="10" rx="2.2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  )

  const toggleButton = (
    <button
      type="button"
      className="auth-password-toggle"
      onClick={() => setVisible((prev) => !prev)}
      aria-label={visible ? 'Hide password' : 'Show password'}
      aria-pressed={visible}
    >
      {visible ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          width="19"
          height="19"
          aria-hidden="true"
        >
          <path d="M2.2 12s3.8-6.5 9.8-6.5 9.8 6.5 9.8 6.5-3.8 6.5-9.8 6.5-9.8-6.5-9.8-6.5z" />
          <circle cx="12" cy="12" r="2.8" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          width="19"
          height="19"
          aria-hidden="true"
        >
          <path d="M3 3l18 18" />
          <path d="M10.58 10.58a2.5 2.5 0 0 0 3.54 3.54" />
          <path d="M9.88 5.09A9.77 9.77 0 0 1 12 4.85c6 0 9.8 7.15 9.8 7.15a16.8 16.8 0 0 1-3.1 4.1" />
          <path d="M6.61 6.61A16.5 16.5 0 0 0 2.2 12s3.8 6.5 9.8 6.5a9.7 9.7 0 0 0 4.2-.92" />
        </svg>
      )}
    </button>
  )

  return (
    <AuthInput
      {...props}
      type={visible ? 'text' : 'password'}
      icon={lockIcon}
      trailingSlot={toggleButton}
    />
  )
}
