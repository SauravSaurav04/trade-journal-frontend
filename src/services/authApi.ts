import type { AuthResult, LoginFormValues, SignupFormValues } from '../types/auth.ts'

/**
 * Integration boundary for future backend authentication API calls.
 *
 * No backend API base URL, authentication endpoints, or OAuth client
 * configuration exist in this repository yet. All methods intentionally
 * return an explicit NOT_CONFIGURED result instead of inventing endpoints
 * or simulating successful authentication.
 */
export interface AuthApiConfig {
  baseUrl?: string
  googleClientId?: string
}

export function getAuthApiConfig(): AuthApiConfig {
  return {
    baseUrl: undefined,
    googleClientId: undefined,
  }
}

export function isAuthApiConfigured(): boolean {
  return Boolean(getAuthApiConfig().baseUrl)
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(getAuthApiConfig().googleClientId)
}

export async function loginRequest(_payload: LoginFormValues): Promise<AuthResult> {
  if (!isAuthApiConfigured()) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message:
        'Login is ready on the frontend, but no backend authentication API is configured yet.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Authentication endpoint integration is pending.',
  }
}

export async function signupRequest(_payload: SignupFormValues): Promise<AuthResult> {
  if (!isAuthApiConfigured()) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message:
        'Signup is ready on the frontend, but no backend authentication API is configured yet.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Registration endpoint integration is pending.',
  }
}

export async function googleAuthRequest(): Promise<AuthResult> {
  if (!isGoogleOAuthConfigured()) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message:
        'Google sign-in is not configured yet. OAuth integration will be enabled once backend credentials are available.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Google OAuth integration is pending.',
  }
}

export async function forgotPasswordRequest(): Promise<AuthResult> {
  if (!isAuthApiConfigured()) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message:
        'Password reset is not connected yet. This flow will be available once the backend API is configured.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Password reset endpoint integration is pending.',
  }
}
