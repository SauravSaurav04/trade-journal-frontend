export interface ApiFieldError {
  field: string
  message: string
}

/**
 * Standard backend error envelope returned by the SelfEdge API.
 * Fields are optional in partial/non-standard error payloads so runtime
 * guards can safely handle unexpected responses.
 */
export interface ApiErrorResponse {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  fieldErrors?: ApiFieldError[]
}

export type ApiErrorCode =
  | 'NOT_CONFIGURED'
  | 'NETWORK_ERROR'
  | 'ABORTED'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'SERVER_ERROR'
  | 'UNKNOWN'

export interface ApiSuccessResult<T> {
  ok: true
  status: number
  data: T
}

export interface ApiErrorResult {
  ok: false
  code: ApiErrorCode
  status?: number
  message: string
  error?: string
  path?: string
  fieldErrors?: ApiFieldError[]
  retryAfterSeconds?: number
}

export type ApiResult<T> = ApiSuccessResult<T> | ApiErrorResult

export interface ApiRequestOptions {
  signal?: AbortSignal
  headers?: Record<string, string>
}
