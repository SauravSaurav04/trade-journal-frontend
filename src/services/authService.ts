import type {
  AuthResponse,
  AuthResult,
  LoginFieldErrors,
  LoginFormValues,
  SignupFieldErrors,
  SignupFormValues,
  UserResponse,
} from '../types/auth.ts'
import { setApiRefreshHandler } from './apiClient.ts'
import {
  forgotPasswordRequest,
  googleAuthRequest,
  loginRequest,
  refreshRequest,
  signupRequest,
} from './authApi.ts'
import { authSession } from './authSession.ts'

let inFlightRefresh: Promise<AuthResult<AuthResponse>> | null = null
let bootstrapPromise: Promise<AuthResult<AuthResponse>> | null = null

/**
 * Application-facing authentication service layer.
 * Keeps UI components decoupled from transport/API implementation details.
 */
export const authService = {
  async login(values: LoginFormValues): Promise<AuthResult<AuthResponse, LoginFieldErrors>> {
    return loginRequest({
      ...values,
      email: values.email.trim(),
    })
  },

  async signup(values: SignupFormValues): Promise<AuthResult<UserResponse, SignupFieldErrors>> {
    return signupRequest({
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
    })
  },

  /**
   * Refreshes the access token using the HttpOnly refresh cookie.
   * Deduplicates concurrent calls via a single in-flight Promise to avoid
   * triggering backend refresh-token reuse detection.
   */
  async restoreSession(): Promise<AuthResult<AuthResponse>> {
    if (inFlightRefresh) {
      return inFlightRefresh
    }

    const startRevision = authSession.getRevision()
    if (!authSession.getState().isAuthenticated) {
      authSession.markInitializing()
    }

    const promise = (async (): Promise<AuthResult<AuthResponse>> => {
      try {
        const result = await refreshRequest()

        if (authSession.getRevision() !== startRevision) {
          return result
        }

        if (result.ok && result.data) {
          authSession.setSession(result.data)
        } else if (result.code === 'UNAUTHORIZED') {
          authSession.clearSession()
        } else {
          authSession.setRestorationError(
            result.message ?? 'Unable to restore your session right now. Please try again later.',
          )
        }

        return result
      } catch {
        const fallbackResult: AuthResult<AuthResponse> = {
          ok: false,
          code: 'UNKNOWN',
          message: 'Unable to restore your session right now. Please try again later.',
        }
        if (authSession.getRevision() === startRevision) {
          authSession.setRestorationError(
            fallbackResult.message ?? 'Unable to restore your session right now.',
          )
        }
        return fallbackResult
      }
    })()

    inFlightRefresh = promise
    try {
      return await promise
    } finally {
      if (inFlightRefresh === promise) {
        inFlightRefresh = null
      }
    }
  },

  /**
   * Idempotent application-bootstrap session restoration.
   * Safe under React StrictMode double-mounts and repeated effect executions:
   * runs at most once per page load and returns the shared result to all callers.
   */
  initializeSession(): Promise<AuthResult<AuthResponse>> {
    if (bootstrapPromise) {
      return bootstrapPromise
    }

    bootstrapPromise = authService.restoreSession()
    return bootstrapPromise
  },

  async continueWithGoogle(): Promise<AuthResult> {
    return googleAuthRequest()
  },

  async requestPasswordReset(): Promise<AuthResult> {
    return forgotPasswordRequest()
  },
}

setApiRefreshHandler(() => authService.restoreSession())
