import type { ApiRequestOptions, ApiResult } from '../types/api.ts'
import type {
  TradingAccount,
  TradingAccountListResponse,
  TradingAccountType,
} from '../types/dashboard.ts'
import { apiClient, isRecord } from './apiClient.ts'

const TRADING_ACCOUNTS_ENDPOINT = '/api/v1/trading-accounts'
const DECIMAL_STRING_PATTERN = /^-?\d+(?:\.\d+)?$/

const VALID_ACCOUNT_TYPES = new Set<TradingAccountType>([
  'LIVE',
  'PAPER',
  'FUNDED',
  'BACKTEST',
])

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isDecimalString(value: unknown): value is string {
  return typeof value === 'string' && DECIMAL_STRING_PATTERN.test(value)
}

function isTradingAccountType(value: unknown): value is TradingAccountType {
  return typeof value === 'string' && VALID_ACCOUNT_TYPES.has(value as TradingAccountType)
}

function isTradingAccount(value: unknown): value is TradingAccount {
  if (!isRecord(value)) {
    return false
  }

  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isNullableString(value.broker) &&
    isTradingAccountType(value.accountType) &&
    isNonEmptyString(value.currency) &&
    isDecimalString(value.initialBalance) &&
    typeof value.archived === 'boolean' &&
    isNonEmptyString(value.createdAt) &&
    isNonEmptyString(value.updatedAt)
  )
}

export function isTradingAccountListResponse(
  value: unknown,
): value is TradingAccountListResponse {
  if (!isRecord(value) || !Array.isArray(value.accounts)) {
    return false
  }

  return value.accounts.every(isTradingAccount)
}

/**
 * Fetches all trading accounts belonging to the authenticated user.
 * Preserves server-provided ordering and includes archived accounts.
 */
export async function getTradingAccounts(
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradingAccountListResponse>> {
  return apiClient.get<TradingAccountListResponse>(TRADING_ACCOUNTS_ENDPOINT, {
    ...options,
    validate: isTradingAccountListResponse,
    invalidResponseMessage: 'Received an unexpected trading accounts response from the server.',
  })
}

export const tradingAccountApi = {
  getTradingAccounts,
}
