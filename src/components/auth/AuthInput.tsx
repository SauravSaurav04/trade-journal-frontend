import React, { useId } from 'react'

export interface AuthInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string
  icon: React.ReactNode
  error?: string
  trailingSlot?: React.ReactNode
}

export const AuthInput: React.FC<AuthInputProps> = ({
  id,
  label,
  icon,
  error,
  trailingSlot,
  className = '',
  ...inputProps
}) => {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`

  return (
    <div className="auth-field">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div
        className={`auth-input-wrap${error ? ' auth-input-wrap--error' : ''}${
          trailingSlot ? ' auth-input-wrap--has-trailing' : ''
        }`}
      >
        <span className="auth-input__icon" aria-hidden="true">
          {icon}
        </span>
        <input
          {...inputProps}
          id={inputId}
          className={`auth-input ${className}`.trim()}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {trailingSlot && <span className="auth-input__trailing">{trailingSlot}</span>}
      </div>
      {error && (
        <p id={errorId} className="auth-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
