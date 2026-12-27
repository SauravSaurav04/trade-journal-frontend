import type {
  ApiErrorResponse,
  AuthResponse,
  AuthResult,
  LoginFieldErrors,
  LoginFormValues,
  SignupFieldErrors,
  SignupFormValues,
  UserResponse,
} from '../types/auth.ts'

const REGISTER_ENDPOINT = '/api/v1/auth/register'
const LOGIN_ENDPOINT = '/api/v1/auth/login'
const REFRESH_ENDPOINT = '/api/v1/auth/refresh'

const LOGIN_FIELD_NAMES = new Set<keyof LoginFormValues>(['email', 'password'])

const SIGNUP_FIELD_NAMES = new Set<keyof SignupFormValues>([
  'firstName',
  'lastName',
  'email',
  'password',
  'acceptedTerms',
])

const MAX_SAFE_ERROR_MESSAGE_LENGTH = 300

const SIGNUP_SUCCESS_MESSAGE = 'Account created successfully. Please log in to continue.'
const LOGIN_SUCCESS_MESSAGE = 'Signed in successfully.'

/**
 * Integration boundary for backend authentication API calls.
 *
 * The backend base URL is configured through VITE_API_BASE_URL.
 * Signup, login, and refresh session restoration are integrated here;
 * Google OAuth and password reset remain unconfigured placeholders.
 */
export interface AuthApiConfig {
  baseUrl?: string
  googleClientId?: string
}

function getRawApiBaseUrl(): string | undefined {
  const value = import.meta.env?.VITE_API_BASE_URL
  return typeof value === 'string' ? value : undefined
}

function normalizeBaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) {
    return undefined
  }

  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return undefined
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined
    }
    return trimmed.replace(/\/+$/, '')
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isUserResponse(value: unknown): value is UserResponse {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.id === 'string' &&
    typeof value.firstName === 'string' &&
    typeof value.lastName === 'string' &&
    typeof value.email === 'string' &&
    typeof value.role === 'string'
  )
}

function isAuthResponse(value: unknown): value is AuthResponse {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.accessToken === 'string' &&
    value.accessToken.trim().length > 0 &&
    typeof value.tokenType === 'string' &&
    value.tokenType.trim().length > 0 &&
    typeof value.expiresIn === 'number' &&
    Number.isFinite(value.expiresIn) &&
    value.expiresIn > 0 &&
    isUserResponse(value.user)
  )
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return isRecord(value)
}

function sanitizeUserMessage(message: unknown, fallback: string): string {
  if (typeof message !== 'string') {
    return fallback
  }

  const trimmed = message.trim()
  if (
    !trimmed ||
    trimmed.length > MAX_SAFE_ERROR_MESSAGE_LENGTH ||
    trimmed.includes('\n\tat ') ||
    /(?:java\.|org\.springframework\.|Exception:|Error:)/.test(trimmed)
  ) {
    return fallback
  }

  return trimmed
}

function mapLoginFieldErrors(apiError: ApiErrorResponse | null): LoginFieldErrors | undefined {
  if (!apiError || !Array.isArray(apiError.fieldErrors)) {
    return undefined
  }

  const mapped: LoginFieldErrors = {}
  for (const entry of apiError.fieldErrors) {
    if (
      isRecord(entry) &&
      typeof entry.field === 'string' &&
      LOGIN_FIELD_NAMES.has(entry.field as keyof LoginFormValues)
    ) {
      const field = entry.field as keyof LoginFieldErrors
      const safeMessage = sanitizeUserMessage(entry.message, '')
      if (safeMessage && !mapped[field]) {
        mapped[field] = safeMessage
      }
    }
  }

  return Object.keys(mapped).length > 0 ? mapped : undefined
}

function formatRateLimitMessage(
  apiError: ApiErrorResponse | null,
  retryAfterHeader: string | null,
): string {
  const baseMessage = sanitizeUserMessage(
    apiError?.message,
    'Too many login attempts. Please try again later.',
  )
  if (!retryAfterHeader) {
    return baseMessage
  }

  const seconds = Number(retryAfterHeader.trim())
  if (Number.isInteger(seconds) && seconds > 0 && seconds <= 3600) {
    return `Too many login attempts. Please try again in ${seconds} ${
      seconds === 1 ? 'second' : 'seconds'
    }.`
  }

  return baseMessage
}

function mapSignupFieldErrors(apiError: ApiErrorResponse | null): SignupFieldErrors | undefined {
  if (!apiError || !Array.isArray(apiError.fieldErrors)) {
    return undefined
  }

  const mapped: SignupFieldErrors = {}
  for (const entry of apiError.fieldErrors) {
    if (
      isRecord(entry) &&
      typeof entry.field === 'string' &&
      SIGNUP_FIELD_NAMES.has(entry.field as keyof SignupFormValues)
    ) {
      const field = entry.field as keyof SignupFormValues
      const safeMessage = sanitizeUserMessage(entry.message, '')
      if (safeMessage && !mapped[field]) {
        mapped[field] = safeMessage
      }
    }
  }

  return Object.keys(mapped).length > 0 ? mapped : undefined
}

async function parseJsonBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text.trim()) {
    return null
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

export function getAuthApiConfig(): AuthApiConfig {
  return {
    baseUrl: normalizeBaseUrl(getRawApiBaseUrl()),
    googleClientId: undefined,
  }
}

export function isAuthApiConfigured(): boolean {
  return Boolean(getAuthApiConfig().baseUrl)
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(getAuthApiConfig().googleClientId)
}

export async function loginRequest(
  payload: LoginFormValues,
): Promise<AuthResult<AuthResponse, LoginFieldErrors>> {
  const rawBaseUrl = getRawApiBaseUrl()
  const baseUrl = normalizeBaseUrl(rawBaseUrl)

  if (!baseUrl) {
    const hasConfiguredValue = Boolean(rawBaseUrl?.trim())
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: hasConfiguredValue
        ? 'Login is currently unavailable due to an invalid server configuration.'
        : 'Login is currently unavailable because the backend API is not configured yet.',
    }
  }

  const requestBody: LoginFormValues = {
    email: payload.email,
    password: payload.password,
    rememberMe: Boolean(payload.rememberMe),
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl}${LOGIN_ENDPOINT}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(requestBody),
    })
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Please check your connection and try again.',
    }
  }

  const body = await parseJsonBody(response)

  if (response.status === 200) {
    if (!isAuthResponse(body)) {
      return {
        ok: false,
        code: 'SERVER_ERROR',
        message: 'Received an unexpected response from the server. Please try again later.',
      }
    }

    return {
      ok: true,
      message: LOGIN_SUCCESS_MESSAGE,
      data: body,
    }
  }

  const apiError = isApiErrorResponse(body) ? body : null
  const fieldErrors = mapLoginFieldErrors(apiError)

  if (response.status === 400) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: sanitizeUserMessage(
        apiError?.message,
        fieldErrors
          ? 'Please check the highlighted fields and try again.'
          : 'Please check your login details and try again.',
      ),
      fieldErrors,
    }
  }

  if (response.status === 401) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: sanitizeUserMessage(apiError?.message, 'Invalid email or password.'),
    }
  }

  if (response.status === 429) {
    return {
      ok: false,
      code: 'RATE_LIMITED',
      message: formatRateLimitMessage(apiError, response.headers.get('Retry-After')),
    }
  }

  if (response.status >= 500) {
    return {
      ok: false,
      code: 'SERVER_ERROR',
      message: 'Something went wrong while signing you in. Please try again later.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Unable to sign you in right now. Please try again later.',
  }
}

export async function signupRequest(
  payload: SignupFormValues,
): Promise<AuthResult<UserResponse, SignupFieldErrors>> {
  const rawBaseUrl = getRawApiBaseUrl()
  const baseUrl = normalizeBaseUrl(rawBaseUrl)

  if (!baseUrl) {
    const hasConfiguredValue = Boolean(rawBaseUrl?.trim())
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: hasConfiguredValue
        ? 'Registration is currently unavailable due to an invalid server configuration.'
        : 'Registration is currently unavailable because the backend API is not configured yet.',
    }
  }

  const requestBody: SignupFormValues = {
    firstName: payload.firstName,
    lastName: payload.lastName,
    email: payload.email,
    password: payload.password,
    acceptedTerms: payload.acceptedTerms,
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl}${REGISTER_ENDPOINT}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(requestBody),
    })
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Please check your connection and try again.',
    }
  }

  const body = await parseJsonBody(response)

  if (response.status === 201) {
    if (!isUserResponse(body)) {
      return {
        ok: false,
        code: 'SERVER_ERROR',
        message: 'Received an unexpected response from the server. Please try again later.',
      }
    }

    return {
      ok: true,
      message: SIGNUP_SUCCESS_MESSAGE,
      data: body,
    }
  }

  const apiError = isApiErrorResponse(body) ? body : null
  const fieldErrors = mapSignupFieldErrors(apiError)

  if (response.status === 400) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: sanitizeUserMessage(
        apiError?.message,
        fieldErrors
          ? 'Please check the highlighted fields and try again.'
          : 'Please check your registration details and try again.',
      ),
      fieldErrors,
    }
  }

  if (response.status === 409) {
    return {
      ok: false,
      code: 'CONFLICT',
      message: sanitizeUserMessage(
        apiError?.message,
        'An account with this email address already exists. Please log in or use a different email.',
      ),
      fieldErrors,
    }
  }

  if (response.status >= 500) {
    return {
      ok: false,
      code: 'SERVER_ERROR',
      message: 'Something went wrong while creating your account. Please try again later.',
    }
  }

  if (response.status === 429) {
    return {
      ok: false,
      code: 'UNKNOWN',
      message: 'Too many registration attempts. Please wait a moment and try again.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Unable to create your account right now. Please try again later.',
  }
}

export async function refreshRequest(): Promise<AuthResult<AuthResponse>> {
  const rawBaseUrl = getRawApiBaseUrl()
  const baseUrl = normalizeBaseUrl(rawBaseUrl)

  if (!baseUrl) {
    const hasConfiguredValue = Boolean(rawBaseUrl?.trim())
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: hasConfiguredValue
        ? 'Session restoration is unavailable due to an invalid server configuration.'
        : 'Session restoration is unavailable because the backend API is not configured yet.',
    }
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl}${REFRESH_ENDPOINT}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      credentials: 'include',
    })
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Please check your connection and try again.',
    }
  }

  const body = await parseJsonBody(response)

  if (response.status === 200) {
    if (!isAuthResponse(body)) {
      return {
        ok: false,
        code: 'SERVER_ERROR',
        message: 'Received an unexpected response from the server. Please try again later.',
      }
    }

    return {
      ok: true,
      data: body,
    }
  }

  const apiError = isApiErrorResponse(body) ? body : null

  if (response.status === 401) {
    return {
      ok: false,
      code: 'UNAUTHORIZED',
      message: sanitizeUserMessage(apiError?.message, 'Invalid or expired refresh token.'),
    }
  }

  if (response.status >= 500) {
    return {
      ok: false,
      code: 'SERVER_ERROR',
      message: 'Unable to restore your session right now. Please try again later.',
    }
  }

  return {
    ok: false,
    code: 'UNKNOWN',
    message: 'Unable to restore your session right now. Please try again later.',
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
