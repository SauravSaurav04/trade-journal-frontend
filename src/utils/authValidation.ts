import type {
  LoginFieldErrors,
  LoginFormValues,
  SignupFieldErrors,
  SignupFormValues,
} from '../types/auth.ts'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const MIN_PASSWORD_LENGTH = 8

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim()
  if (!trimmed) {
    return 'Email address is required.'
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Please enter a valid email address.'
  }
  return undefined
}

export function validateLoginForm(values: LoginFormValues): LoginFieldErrors {
  const errors: LoginFieldErrors = {}

  const emailError = validateEmail(values.email)
  if (emailError) {
    errors.email = emailError
  }

  if (!values.password) {
    errors.password = 'Password is required.'
  }

  return errors
}

export function validateSignupForm(values: SignupFormValues): SignupFieldErrors {
  const errors: SignupFieldErrors = {}

  if (!values.firstName.trim()) {
    errors.firstName = 'First name is required.'
  }

  if (!values.lastName.trim()) {
    errors.lastName = 'Last name is required.'
  }

  const emailError = validateEmail(values.email)
  if (emailError) {
    errors.email = emailError
  }

  if (!values.password) {
    errors.password = 'Password is required.'
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms = 'You must agree to the Terms of Service and Privacy Policy.'
  }

  return errors
}

export function hasValidationErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean)
}
