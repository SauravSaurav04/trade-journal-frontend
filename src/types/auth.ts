export type AuthRoute = 'landing' | 'login' | 'signup'

export interface LoginFormValues {
  email: string
  password: string
  rememberMe: boolean
}

export interface SignupFormValues {
  firstName: string
  lastName: string
  email: string
  password: string
  acceptedTerms: boolean
}

export type LoginFieldErrors = Partial<Record<'email' | 'password', string>>

export type SignupFieldErrors = Partial<
  Record<'firstName' | 'lastName' | 'email' | 'password' | 'acceptedTerms', string>
>

export type AuthStatusCode = 'NOT_CONFIGURED' | 'NETWORK_ERROR' | 'UNAUTHORIZED' | 'UNKNOWN'

export interface AuthResult<T = void> {
  ok: boolean
  code?: AuthStatusCode
  message?: string
  data?: T
}

export interface AuthNotice {
  tone: 'info' | 'warning'
  message: string
}
