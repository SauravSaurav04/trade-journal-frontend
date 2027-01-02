export type AuthRoute =
  | 'landing'
  | 'login'
  | 'signup'
  | 'dashboard'
  | 'trades'
  | 'add-trade'
  | 'trade-details'
  | 'trade-edit'
  | 'journal'
  | 'journal-trade'
  | 'journal-edit'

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

export type AuthStatusCode =
  | 'NOT_CONFIGURED'
  | 'NETWORK_ERROR'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'UNAUTHORIZED'
  | 'UNKNOWN'

export interface UserResponse {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
}

export interface AuthResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: UserResponse
}

export type AuthInitializationStatus =
  | 'idle'
  | 'initializing'
  | 'authenticated'
  | 'unauthenticated'
  | 'error'

export interface AuthState {
  status: AuthInitializationStatus
  isInitialized: boolean
  isAuthenticated: boolean
  accessToken: string | null
  tokenType: string | null
  expiresIn: number | null
  user: UserResponse | null
  restorationError: string | null
}

import type { ApiErrorResponse, ApiFieldError } from './api.ts'

export type { ApiErrorResponse, ApiFieldError }

export interface AuthResult<
  T = void,
  E extends Partial<Record<string, string>> = Partial<Record<string, string>>,
> {
  ok: boolean
  code?: AuthStatusCode
  message?: string
  data?: T
  fieldErrors?: E
}

export interface AuthNotice {
  tone: 'info' | 'warning' | 'success'
  message: string
}
