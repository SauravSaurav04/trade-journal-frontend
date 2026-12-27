import React, { useId, useRef, useState } from 'react'
import { authService } from '../../services/authService.ts'
import type { AuthNotice, SignupFieldErrors, SignupFormValues } from '../../types/auth.ts'
import { hasValidationErrors, validateSignupForm } from '../../utils/authValidation.ts'
import { AuthInput } from './AuthInput.tsx'
import { AuthModalShell } from './AuthModalShell.tsx'
import { PasswordInput } from './PasswordInput.tsx'

export interface SignupModalProps {
  onClose: () => void
  onSwitchToLogin: () => void
  onSignupSuccess?: (message: string) => void
}

const USER_ICON = (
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
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20c0-3.6 3.4-6.2 7.5-6.2s7.5 2.6 7.5 6.2" />
  </svg>
)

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

export const SignupModal: React.FC<SignupModalProps> = ({
  onClose,
  onSwitchToLogin,
  onSignupSuccess,
}) => {
  const termsErrorId = useId()
  const isSubmittingRef = useRef(false)
  const [values, setValues] = useState<SignupFormValues>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    acceptedTerms: false,
  })
  const [errors, setErrors] = useState<SignupFieldErrors>({})
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(null)

  const updateField = <K extends keyof SignupFormValues>(field: K, value: SignupFormValues[K]) => {
    const nextValues = { ...values, [field]: value }
    setValues(nextValues)
    setNotice(null)

    if (hasSubmitted) {
      const clientErrors = validateSignupForm(nextValues)
      setErrors((prev) => {
        const nextErrors = { ...prev }
        if (clientErrors[field]) {
          nextErrors[field] = clientErrors[field]
        } else {
          delete nextErrors[field]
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

    const validationErrors = validateSignupForm(values)
    setErrors(validationErrors)

    if (hasValidationErrors(validationErrors)) {
      return
    }

    isSubmittingRef.current = true
    setIsSubmitting(true)
    try {
      const result = await authService.signup(values)
      if (!result.ok) {
        if (result.fieldErrors) {
          setErrors((prev) => ({ ...prev, ...result.fieldErrors }))
        }
        setNotice({
          tone: result.code === 'NOT_CONFIGURED' ? 'info' : 'warning',
          message:
            result.message ??
            'Account creation service is currently unavailable. Please try again later.',
        })
        return
      }

      const successMessage =
        result.message ?? 'Account created successfully. Please log in to continue.'
      setNotice({
        tone: 'success',
        message: successMessage,
      })

      if (onSignupSuccess) {
        onSignupSuccess(successMessage)
      } else {
        onSwitchToLogin()
      }
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  const handleGoogleSignup = async () => {
    setNotice(null)
    const result = await authService.continueWithGoogle()
    if (!result.ok) {
      setNotice({
        tone: 'info',
        message: result.message ?? 'Google sign-in is not configured yet.',
      })
    }
  }

  const handlePolicyClick = (policyName: 'Terms of Service' | 'Privacy Policy') => {
    setNotice({
      tone: 'info',
      message: `${policyName} page is not published yet and will be linked here once available.`,
    })
  }

  return (
    <AuthModalShell
      title="Create Your Account"
      subtitle="Join SelfEdge and start your trading journey"
      notice={notice}
      onClose={onClose}
      onGoogleClick={handleGoogleSignup}
      googleDisabled={isSubmitting}
      footerPrompt="Already have an account?"
      footerActionLabel="Login"
      footerActionHref="/login"
      onFooterAction={onSwitchToLogin}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form__fields">
          <div className="auth-form__row">
            <AuthInput
              name="firstName"
              type="text"
              label="First Name"
              placeholder="Enter First Name"
              autoComplete="given-name"
              icon={USER_ICON}
              value={values.firstName}
              error={errors.firstName}
              onChange={(event) => updateField('firstName', event.target.value)}
            />

            <AuthInput
              name="lastName"
              type="text"
              label="Last Name"
              placeholder="Enter Last Name"
              autoComplete="family-name"
              icon={USER_ICON}
              value={values.lastName}
              error={errors.lastName}
              onChange={(event) => updateField('lastName', event.target.value)}
            />
          </div>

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
            placeholder="Create a password"
            autoComplete="new-password"
            value={values.password}
            error={errors.password}
            onChange={(event) => updateField('password', event.target.value)}
          />
        </div>

        <div className="auth-terms">
          <label
            className={`auth-checkbox auth-checkbox--terms${
              errors.acceptedTerms ? ' auth-checkbox--error' : ''
            }`}
          >
            <input
              type="checkbox"
              className="auth-checkbox__input"
              checked={values.acceptedTerms}
              aria-invalid={errors.acceptedTerms ? true : undefined}
              aria-describedby={errors.acceptedTerms ? termsErrorId : undefined}
              onChange={(event) => updateField('acceptedTerms', event.target.checked)}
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
            <span className="auth-checkbox__label">
              I agree to the{' '}
              <button
                type="button"
                className="auth-inline-link"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  handlePolicyClick('Terms of Service')
                }}
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                className="auth-inline-link"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  handlePolicyClick('Privacy Policy')
                }}
              >
                Privacy Policy
              </button>
            </span>
          </label>
          {errors.acceptedTerms && (
            <p id={termsErrorId} className="auth-field__error" role="alert">
              {errors.acceptedTerms}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isSubmitting}
        >
          <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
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
