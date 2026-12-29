import type {
  ApiErrorCode,
  ApiErrorResponse,
  ApiErrorResult,
  ApiFieldError,
  ApiRequestOptions,
  ApiResult,
} from '../types/api.ts'
import { authSession } from './authSession.ts'

const MAX_SAFE_ERROR_MESSAGE_LENGTH = 300
const REFRESH_ENDPOINT_PATH = '/api/v1/auth/refresh'
const STACK_TRACE_PATTERN = /(?:java\.|org\.springframework\.|Exception:|Error:)/

export type ApiResponseValidator<T> = (value: unknown) => value is T

export interface ApiGetOptions<T> extends ApiRequestOptions {
  validate?: ApiResponseValidator<T>
  invalidResponseMessage?: string
  includeAuth?: boolean
  retryOnUnauthorized?: boolean
}

export interface ApiRefreshResult {
  ok: boolean
  code?: string
  message?: string
  data?: {
    accessToken: string
    tokenType: string
  }
}

export type ApiRefreshHandler = () => Promise<ApiRefreshResult>

let refreshHandler: ApiRefreshHandler | null = null

/**
 * Registers the application's single-flight session refresh handler
 * (wired by authService.ts to avoid circular imports).
 */
export function setApiRefreshHandler(handler: ApiRefreshHandler | null): void {
  refreshHandler = handler
}

export function getRawApiBaseUrl(): string | undefined {
  const value = import.meta.env?.VITE_API_BASE_URL
  return typeof value === 'string' ? value : undefined
}

export function normalizeBaseUrl(rawUrl: string | undefined): string | undefined {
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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return isRecord(value)
}

export function sanitizeUserMessage(message: unknown, fallback: string): string {
  if (typeof message !== 'string') {
    return fallback
  }

  const trimmed = message.trim()
  if (
    !trimmed ||
    trimmed.length > MAX_SAFE_ERROR_MESSAGE_LENGTH ||
    trimmed.includes('\n\tat ') ||
    STACK_TRACE_PATTERN.test(trimmed)
  ) {
    return fallback
  }

  return trimmed
}

export async function parseJsonBody(response: Response): Promise<unknown> {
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

interface ParsedBodyResult {
  ok: boolean
  empty: boolean
  value: unknown
}

async function parseJsonBodyDetailed(response: Response): Promise<ParsedBodyResult> {
  let text: string
  try {
    text = await response.text()
  } catch {
    return { ok: false, empty: false, value: null }
  }

  if (!text.trim()) {
    return { ok: true, empty: true, value: null }
  }

  try {
    return { ok: true, empty: false, value: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, empty: false, value: null }
  }
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  )
}

function isRefreshPath(path: string): boolean {
  const pathOnly = path.split('?')[0].replace(/\/+$/, '')
  return pathOnly === REFRESH_ENDPOINT_PATH
}

function sanitizeFieldErrors(raw: unknown): ApiFieldError[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined
  }

  const sanitized: ApiFieldError[] = []
  for (const entry of raw) {
    if (!isRecord(entry) || typeof entry.field !== 'string') {
      continue
    }
    const field = entry.field.trim()
    const message = sanitizeUserMessage(entry.message, '')
    if (field && message) {
      sanitized.push({ field, message })
    }
  }

  return sanitized.length > 0 ? sanitized : undefined
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined
  }
  const seconds = Number(headerValue.trim())
  if (Number.isInteger(seconds) && seconds > 0 && seconds <= 3600) {
    return seconds
  }
  return undefined
}

function getDefaultErrorMessage(status: number, retryAfterSeconds?: number): string {
  switch (status) {
    case 400:
      return 'The request could not be processed. Please check your input and try again.'
    case 401:
      return 'Your session has expired. Please log in again.'
    case 403:
      return 'You do not have permission to access this resource.'
    case 404:
      return 'The requested resource could not be found.'
    case 409:
      return 'The request conflicted with the current state of the resource.'
    case 429:
      if (retryAfterSeconds !== undefined) {
        return `Too many requests. Please try again in ${retryAfterSeconds} ${
          retryAfterSeconds === 1 ? 'second' : 'seconds'
        }.`
      }
      return 'Too many requests. Please try again later.'
    default:
      if (status >= 500) {
        return 'Something went wrong on the server. Please try again later.'
      }
      return 'Unable to complete your request right now. Please try again later.'
  }
}

function mapStatusToErrorCode(status: number): ApiErrorCode {
  if (status === 400) return 'VALIDATION_ERROR'
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 429) return 'RATE_LIMITED'
  if (status >= 500) return 'SERVER_ERROR'
  return 'UNKNOWN'
}

function buildHttpErrorResult(
  status: number,
  body: unknown,
  retryAfterHeader: string | null,
): ApiErrorResult {
  const apiError = isApiErrorResponse(body) ? body : null
  const retryAfterSeconds = status === 429 ? parseRetryAfterSeconds(retryAfterHeader) : undefined
  const fallback = getDefaultErrorMessage(status, retryAfterSeconds)
  const rawMessage =
    status >= 500 ? fallback : sanitizeUserMessage(apiError?.message, fallback)
  const fieldErrors = sanitizeFieldErrors(apiError?.fieldErrors)

  const result: ApiErrorResult = {
    ok: false,
    code: mapStatusToErrorCode(status),
    status,
    message: rawMessage,
  }

  if (apiError && typeof apiError.error === 'string') {
    const safeError = sanitizeUserMessage(apiError.error, '')
    if (safeError) {
      result.error = safeError
    }
  }

  if (apiError && typeof apiError.path === 'string') {
    const safePath = sanitizeUserMessage(apiError.path, '')
    if (safePath) {
      result.path = safePath
    }
  }

  if (fieldErrors) {
    result.fieldErrors = fieldErrors
  }

  if (retryAfterSeconds !== undefined) {
    result.retryAfterSeconds = retryAfterSeconds
  }

  return result
}

function buildAbortedResult(): ApiErrorResult {
  return {
    ok: false,
    code: 'ABORTED',
    message: 'The request was cancelled.',
  }
}

function buildRefreshFailureResult(
  refreshResult: ApiRefreshResult,
  originalError: ApiErrorResult,
): ApiErrorResult {
  if (refreshResult.code === 'NETWORK_ERROR') {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      status: 401,
      message: sanitizeUserMessage(
        refreshResult.message,
        'Unable to reach the server. Please check your connection and try again.',
      ),
    }
  }

  if (refreshResult.code === 'SERVER_ERROR') {
    return {
      ok: false,
      code: 'SERVER_ERROR',
      status: 401,
      message: sanitizeUserMessage(
        refreshResult.message,
        'Unable to restore your session right now. Please try again later.',
      ),
    }
  }

  if (refreshResult.code === 'NOT_CONFIGURED') {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      status: 401,
      message: sanitizeUserMessage(
        refreshResult.message,
        'Session restoration is unavailable because the backend API is not configured yet.',
      ),
    }
  }

  return {
    ...originalError,
    code: 'UNAUTHORIZED',
    status: 401,
    message: sanitizeUserMessage(
      refreshResult.message ?? originalError.message,
      'Your session has expired. Please log in again.',
    ),
  }
}

function buildHeaders(
  customHeaders: Record<string, string> | undefined,
  includeAuth: boolean,
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (customHeaders) {
    for (const [key, value] of Object.entries(customHeaders)) {
      if (key.toLowerCase() === 'authorization') {
        continue
      }
      headers[key] = value
    }
  }

  if (includeAuth) {
    const authHeader = authSession.getAuthorizationHeader()
    if (authHeader) {
      headers.Authorization = authHeader
    }
  }

  return headers
}

async function executeGet<T>(
  path: string,
  options: ApiGetOptions<T>,
  hasRetried: boolean,
): Promise<ApiResult<T>> {
  const rawBaseUrl = getRawApiBaseUrl()
  const baseUrl = normalizeBaseUrl(rawBaseUrl)

  if (!baseUrl) {
    const hasConfiguredValue = Boolean(rawBaseUrl?.trim())
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: hasConfiguredValue
        ? 'API request failed due to an invalid server configuration.'
        : 'API request failed because the backend API is not configured yet.',
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const includeAuth = options.includeAuth !== false
  const canRetryOnUnauthorized =
    options.retryOnUnauthorized !== false &&
    includeAuth &&
    !hasRetried &&
    !isRefreshPath(normalizedPath)

  const requestStartRevision = authSession.getRevision()

  let response: Response
  try {
    response = await fetch(`${baseUrl}${normalizedPath}`, {
      method: 'GET',
      headers: buildHeaders(options.headers, includeAuth),
      credentials: 'include',
      signal: options.signal,
    })
  } catch (error) {
    if (options.signal?.aborted || isAbortError(error)) {
      return buildAbortedResult()
    }
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Please check your connection and try again.',
    }
  }

  if (response.status === 204) {
    return {
      ok: true,
      status: 204,
      data: undefined as T,
    }
  }

  const parsed = await parseJsonBodyDetailed(response)

  if (response.status === 401) {
    const originalError = buildHttpErrorResult(
      401,
      parsed.ok ? parsed.value : null,
      response.headers.get('Retry-After'),
    )

    if (!canRetryOnUnauthorized || !refreshHandler) {
      return originalError
    }

    if (options.signal?.aborted) {
      return buildAbortedResult()
    }

    // A newer login, logout, or refresh occurred while this request was in flight.
    // Never trigger refresh or disturb the newer session on behalf of a stale 401.
    if (authSession.getRevision() !== requestStartRevision) {
      return originalError
    }

    const refreshResult = await refreshHandler()

    if (options.signal?.aborted) {
      return buildAbortedResult()
    }

    if (refreshResult.ok && refreshResult.data) {
      // Only retry if the active in-memory session matches the refreshed token.
      // If a different login superseded the session mid-flight, bail out safely.
      const currentState = authSession.getState()
      if (
        currentState.isAuthenticated &&
        currentState.accessToken === refreshResult.data.accessToken
      ) {
        return executeGet<T>(normalizedPath, options, true)
      }
      return originalError
    }

    return buildRefreshFailureResult(refreshResult, originalError)
  }

  if (!response.ok) {
    return buildHttpErrorResult(
      response.status,
      parsed.ok ? parsed.value : null,
      response.headers.get('Retry-After'),
    )
  }

  if (!parsed.ok) {
    return {
      ok: false,
      code: 'INVALID_RESPONSE',
      status: response.status,
      message:
        options.invalidResponseMessage ??
        'Received an unexpected response from the server. Please try again later.',
    }
  }

  if (options.validate && !options.validate(parsed.value)) {
    return {
      ok: false,
      code: 'INVALID_RESPONSE',
      status: response.status,
      message:
        options.invalidResponseMessage ??
        'Received an unexpected response from the server. Please try again later.',
    }
  }

  return {
    ok: true,
    status: response.status,
    data: parsed.value as T,
  }
}

export const apiClient = {
  getBaseUrl(): string | undefined {
    return normalizeBaseUrl(getRawApiBaseUrl())
  },

  get<T>(path: string, options: ApiGetOptions<T> = {}): Promise<ApiResult<T>> {
    return executeGet<T>(path, options, false)
  },
}
