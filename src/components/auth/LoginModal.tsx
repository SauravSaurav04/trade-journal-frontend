import React, { useRef, useState } from 'react'
import { authService } from '../../services/authService.ts'
import { authSession } from '../../services/authSession.ts'
import type {
  AuthNotice,
  AuthResponse,
  LoginFieldErrors,
  LoginFormValues,
} from '../../types/auth.ts'
import { hasValidationErrors, validateLoginForm } from '../../utils/authValidation.ts'
import { AuthInput } from './AuthInput.tsx'
import { AuthModalShell } from './AuthModalShell.tsx'
import { PasswordInput } from './PasswordInput.tsx'

export interface LoginModalProps {
  onClose: () => void
  onSwitchToSignup: () => void
  initialNotice?: AuthNotice | null
  onLoginSuccess?: (auth: AuthResponse) => void
}

const MAIL_ICON = (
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
    <rect x="3" y="5" width="18" height="14" rx="2.2" />
    <path d="M3.5 6.8L12 13l8.5-6.2" />
  </svg>
)

export const LoginModal: React.FC<LoginModalProps> = ({
  onClose,
  onSwitchToSignup,
  initialNotice,
  onLoginSuccess,
}) => {
  const isSubmittingRef = useRef(false)
  const [values, setValues] = useState<LoginFormValues>({
    email: '',
    password: '',
    rememberMe: false,
  })
  const [errors, setErrors] = useState<LoginFieldErrors>({})
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(initialNotice ?? null)

  const updateField = <K extends keyof LoginFormValues>(field: K, value: LoginFormValues[K]) => {
    const nextValues = { ...values, [field]: value }
    setValues(nextValues)
    setNotice(null)

    if (hasSubmitted && (field === 'email' || field === 'password')) {
      const errorField: keyof LoginFieldErrors = field
      const clientErrors = validateLoginForm(nextValues)
      setErrors((prev) => {
        const nextErrors = { ...prev }
        if (clientErrors[errorField]) {
          nextErrors[errorField] = clientErrors[errorField]
        } else {
          delete nextErrors[errorField]
        }
        return nextErrors
      })
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmittingRef.current) {
      return
    }

    setHasSubmitted(true)
    setNotice(null)

    const validationErrors = validateLoginForm(values)
    setErrors(validationErrors)

    if (hasValidationErrors(validationErrors)) {
      return
    }

    isSubmittingRef.current = true
    setIsSubmitting(true)
    try {
      const result = await authService.login(values)
      if (!result.ok || !result.data) {
        if (result.fieldErrors) {
          setErrors((prev) => ({ ...prev, ...result.fieldErrors }))
        }
        setNotice({
          tone: result.code === 'NOT_CONFIGURED' ? 'info' : 'warning',
          message:
            result.message ??
            'Authentication service is currently unavailable. Please try again later.',
        })
        return
      }

      authSession.setSession(result.data)
      setValues((prev) => ({ ...prev, password: '' }))
      setNotice({
        tone: 'success',
        message: result.message ?? 'Signed in successfully.',
      })

      if (onLoginSuccess) {
        onLoginSuccess(result.data)
      } else {
        onClose()
      }
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const handleGoogleLogin = async () => {
    setNotice(null)
    const result = await authService.continueWithGoogle()
    if (!result.ok) {
      setNotice({
        tone: 'info',
        message:
          result.message ?? 'Google sign-in is not configured yet.',
      })
    }
  }

  const handleForgotPassword = async () => {
    setNotice(null)
    const result = await authService.requestPasswordReset()
    if (!result.ok) {
      setNotice({
        tone: 'info',
        message:
          result.message ?? 'Password reset is not connected yet.',
      })
    }
  }

  return (
    <AuthModalShell
      title="Welcome Back"
      subtitle="Login to your SelfEdge account"
      notice={notice}
      onClose={onClose}
      onGoogleClick={handleGoogleLogin}
      googleDisabled={isSubmitting}
      footerPrompt="Don't have an account?"
      footerActionLabel="Create an Account"
      footerActionHref="/signup"
      onFooterAction={onSwitchToSignup}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form__fields">
          <AuthInput
            name="email"
            type="email"
            label="Email Address"
            placeholder="Enter your email"
            autoComplete="email"
            icon={MAIL_ICON}
            value={values.email}
            error={errors.email}
            onChange={(event) => updateField('email', event.target.value)}
          />

          <PasswordInput
            name="password"
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={values.password}
            error={errors.password}
            onChange={(event) => updateField('password', event.target.value)}
          />
        </div>

        <div className="auth-form__options">
          <label className="auth-checkbox">
            <input
              type="checkbox"
              className="auth-checkbox__input"
              checked={values.rememberMe}
              onChange={(event) => updateField('rememberMe', event.target.checked)}
            />
            <span className="auth-checkbox__box" aria-hidden="true">
              <svg
                viewBox="0 0 12 10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="10"
                height="10"
              >
                <path d="M1.5 5.2L4.4 8.2L10.5 1.8" />
              </svg>
            </span>
            <span className="auth-checkbox__label">Remember me</span>
          </label>

          <button
            type="button"
            className="auth-text-link"
            onClick={handleForgotPassword}
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isSubmitting}
        >
          <span>{isSubmitting ? 'Checking...' : 'Login'}</span>
          <svg
            className="auth-submit-btn__arrow"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            width="18"
            height="18"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
            <path d="M13 6l6 6-6 6" />
          </svg>
        </button>
      </form>
    </AuthModalShell>
  )
}
