import type { ApiRequestOptions, ApiResult } from '../types/api.ts'
import type { StrategyListResponse, StrategyResponse } from '../types/strategy.ts'
import { apiClient, isRecord } from './apiClient.ts'

const STRATEGIES_ENDPOINT = '/api/v1/strategies'

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isStrategyResponse(value: unknown): value is StrategyResponse {
  if (!isRecord(value)) {
    return false
  }
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isNullableString(value.description) &&
    typeof value.archived === 'boolean' &&
    isNonEmptyString(value.createdAt) &&
    isNonEmptyString(value.updatedAt)
  )
}

export function isStrategyListResponse(value: unknown): value is StrategyListResponse {
  if (!isRecord(value) || !Array.isArray(value.strategies)) {
    return false
  }
  return value.strategies.every(isStrategyResponse)
}

/**
 * Fetches all strategies belonging to the authenticated user (read-only),
 * ordered alphabetically by name ascending.
 */
export async function getStrategies(
  options: ApiRequestOptions = {},
): Promise<ApiResult<StrategyListResponse>> {
  return apiClient.get<StrategyListResponse>(STRATEGIES_ENDPOINT, {
    ...options,
    validate: isStrategyListResponse,
    invalidResponseMessage: 'Received an unexpected strategies response from the server.',
  })
}

export const strategyApi = {
  getStrategies,
}
