import type { ApiErrorResult, ApiRequestOptions, ApiResult } from '../types/api.ts'
import type {
  AssetClass,
  DashboardDateRange,
  ResolvedDashboardPeriod,
  TradeSide,
  TradeStatus,
} from '../types/dashboard.ts'
import type {
  TradeCreateRequest,
  TradeDetailResponse,
  TradeListItem,
  TradeSortDirection,
  TradeSortField,
  TradesExportParams,
  TradesPageResponse,
  TradesQueryParams,
  TradeUpdateRequest,
} from '../types/trades.ts'
import { apiClient, isRecord, type ApiBlobResponse } from './apiClient.ts'

const TRADES_ENDPOINT = '/api/v1/trades'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DECIMAL_STRING_PATTERN = /^-?\d+(?:\.\d+)?$/
const NON_NEGATIVE_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const VALID_DATE_RANGES = new Set<DashboardDateRange>([
  'TODAY',
  'THIS_WEEK',
  'LAST_7_DAYS',
  'LAST_30_DAYS',
  'LAST_90_DAYS',
  'THIS_MONTH',
  'LAST_MONTH',
  'THIS_YEAR',
  'ALL_TIME',
  'CUSTOM',
])

const VALID_ASSET_CLASSES = new Set<AssetClass>([
  'STOCK',
  'OPTIONS',
  'FOREX',
  'CRYPTO',
  'FUTURES',
  'COMMODITY',
  'INDEX',
  'OTHER',
])

const VALID_TRADE_SIDES = new Set<TradeSide>(['BUY', 'SELL'])
const VALID_TRADE_STATUSES = new Set<TradeStatus>(['OPEN', 'CLOSED'])

const VALID_SORT_FIELDS = new Set<TradeSortField>([
  'TRADE_NUMBER',
  'INSTRUMENT',
  'TRADE_DATE',
  'SIDE',
  'QUANTITY',
  'FEES',
  'SWAP_FEE',
  'ENTRY_PRICE',
  'EXIT_PRICE',
  'PLANNED_RISK',
  'R_MULTIPLE',
  'NET_PNL',
  'STATUS',
  'ASSET_CLASS',
  'STRATEGY',
  'GROSS_PNL',
  'STOP_LOSS',
  'TAKE_PROFIT',
])

const VALID_SORT_DIRECTIONS = new Set<TradeSortDirection>(['ASC', 'DESC'])

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isDecimalString(value: unknown): value is string {
  return typeof value === 'string' && DECIMAL_STRING_PATTERN.test(value)
}

function isNullableDecimalString(value: unknown): value is string | null {
  return value === null || isDecimalString(value)
}

function isNullableNonNegativeDecimalString(value: unknown): value is string | null {
  return (
    value === null || (typeof value === 'string' && NON_NEGATIVE_DECIMAL_PATTERN.test(value))
  )
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 1
}

function isValidIsoCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value)
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1) {
    return false
  }
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= daysInMonth[month - 1]
}

function validationError(message: string): ApiErrorResult {
  return {
    ok: false,
    code: 'VALIDATION_ERROR',
    message,
  }
}

function normalizeOptionalString(value: string | undefined): string | undefined {
  if (typeof value !== 'string') {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function isResolvedPeriod(value: unknown): value is ResolvedDashboardPeriod {
  if (!isRecord(value)) {
    return false
  }
  return (
    typeof value.dateRange === 'string' &&
    VALID_DATE_RANGES.has(value.dateRange as DashboardDateRange) &&
    isNonEmptyString(value.timezone) &&
    isNullableString(value.from) &&
    isNullableString(value.to)
  )
}

function isTradeListItem(value: unknown): value is TradeListItem {
  if (!isRecord(value)) {
    return false
  }
  return (
    isNonEmptyString(value.id) &&
    isPositiveInteger(value.tradeNumber) &&
    isNonEmptyString(value.instrument) &&
    typeof value.assetClass === 'string' &&
    VALID_ASSET_CLASSES.has(value.assetClass as AssetClass) &&
    typeof value.side === 'string' &&
    VALID_TRADE_SIDES.has(value.side as TradeSide) &&
    typeof value.status === 'string' &&
    VALID_TRADE_STATUSES.has(value.status as TradeStatus) &&
    isNullableString(value.strategyId) &&
    isNullableString(value.strategyName) &&
    isNullableDecimalString(value.entryPrice) &&
    isNullableDecimalString(value.exitPrice) &&
    isDecimalString(value.quantity) &&
    isNullableDecimalString(value.stopLoss) &&
    isNullableDecimalString(value.takeProfit) &&
    isNullableDecimalString(value.fees) &&
    isNullableDecimalString(value.swapFee) &&
    isNullableNonNegativeDecimalString(value.plannedRisk) &&
    isNullableDecimalString(value.grossPnl) &&
    isNullableDecimalString(value.netPnl) &&
    isNullableDecimalString(value.rMultiple) &&
    isNullableString(value.openedAt) &&
    isNullableString(value.closedAt) &&
    isNullableString(value.tradeDate)
  )
}

export function isTradesPageResponse(value: unknown): value is TradesPageResponse {
  if (!isRecord(value) || !Array.isArray(value.trades)) {
    return false
  }
  return (
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.currency) &&
    typeof value.accountArchived === 'boolean' &&
    isResolvedPeriod(value.period) &&
    isNullableString(value.search) &&
    typeof value.sortBy === 'string' &&
    VALID_SORT_FIELDS.has(value.sortBy as TradeSortField) &&
    typeof value.sortDir === 'string' &&
    VALID_SORT_DIRECTIONS.has(value.sortDir as TradeSortDirection) &&
    isNonNegativeInteger(value.page) &&
    isPositiveInteger(value.size) &&
    isNonNegativeInteger(value.totalElements) &&
    isNonNegativeInteger(value.totalPages) &&
    value.trades.every(isTradeListItem)
  )
}

export function isTradeDetailResponse(value: unknown): value is TradeDetailResponse {
  if (!isRecord(value)) {
    return false
  }
  return (
    isTradeListItem(value) &&
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.accountName) &&
    typeof value.accountArchived === 'boolean' &&
    isNonEmptyString(value.currency) &&
    isNullableString(value.notes) &&
    isNonEmptyString(value.createdAt) &&
    isNonEmptyString(value.updatedAt)
  )
}

function buildTradesQuery(
  params: TradesQueryParams,
): { ok: true; query: string } | { ok: false; error: ApiErrorResult } {
  const normalizedAccountId = typeof params.accountId === 'string' ? params.accountId.trim() : ''
  if (!UUID_PATTERN.test(normalizedAccountId)) {
    return {
      ok: false,
      error: validationError('A valid trading account ID (UUID) is required.'),
    }
  }

  const dateRange = params.dateRange
  if (dateRange !== undefined && !VALID_DATE_RANGES.has(dateRange)) {
    return { ok: false, error: validationError('Invalid date range.') }
  }

  const fromDate = normalizeOptionalString(params.fromDate)
  const toDate = normalizeOptionalString(params.toDate)
  const timezone = normalizeOptionalString(params.timezone)
  const search = normalizeOptionalString(params.search)

  if (dateRange === 'CUSTOM') {
    if (!fromDate || !toDate) {
      return {
        ok: false,
        error: validationError('Both fromDate and toDate are required for a CUSTOM date range.'),
      }
    }
    if (!isValidIsoCalendarDate(fromDate) || !isValidIsoCalendarDate(toDate)) {
      return {
        ok: false,
        error: validationError('Custom date range values must use valid YYYY-MM-DD dates.'),
      }
    }
    if (fromDate > toDate) {
      return {
        ok: false,
        error: validationError('fromDate must be on or before toDate.'),
      }
    }
  } else if (fromDate !== undefined || toDate !== undefined) {
    return {
      ok: false,
      error: validationError('fromDate and toDate can only be supplied when dateRange is CUSTOM.'),
    }
  }

  if (params.sortBy !== undefined && !VALID_SORT_FIELDS.has(params.sortBy)) {
    return { ok: false, error: validationError('Invalid sort field.') }
  }
  if (params.sortDir !== undefined && !VALID_SORT_DIRECTIONS.has(params.sortDir)) {
    return { ok: false, error: validationError('Invalid sort direction.') }
  }
  if (params.page !== undefined && (!Number.isInteger(params.page) || params.page < 0)) {
    return { ok: false, error: validationError('Page index must be a non-negative integer.') }
  }
  if (
    params.size !== undefined &&
    (!Number.isInteger(params.size) || params.size < 1 || params.size > 100)
  ) {
    return { ok: false, error: validationError('Page size must be between 1 and 100.') }
  }

  const searchParams = new URLSearchParams()
  searchParams.set('accountId', normalizedAccountId)
  if (dateRange !== undefined) {
    searchParams.set('dateRange', dateRange)
  }
  if (timezone !== undefined) {
    searchParams.set('timezone', timezone)
  }
  if (dateRange === 'CUSTOM' && fromDate !== undefined && toDate !== undefined) {
    searchParams.set('fromDate', fromDate)
    searchParams.set('toDate', toDate)
  }
  if (search !== undefined) {
    searchParams.set('search', search)
  }
  if (params.sortBy !== undefined) {
    searchParams.set('sortBy', params.sortBy)
  }
  if (params.sortDir !== undefined) {
    searchParams.set('sortDir', params.sortDir)
  }
  if (params.page !== undefined) {
    searchParams.set('page', String(params.page))
  }
  if (params.size !== undefined) {
    searchParams.set('size', String(params.size))
  }

  return { ok: true, query: searchParams.toString() }
}

export async function getTrades(
  params: TradesQueryParams,
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradesPageResponse>> {
  const built = buildTradesQuery(params)
  if (!built.ok) {
    return built.error
  }

  return apiClient.get<TradesPageResponse>(`${TRADES_ENDPOINT}?${built.query}`, {
    ...options,
    validate: isTradesPageResponse,
    invalidResponseMessage: 'Received an unexpected trades response from the server.',
  })
}

export async function getTradeById(
  tradeId: string,
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradeDetailResponse>> {
  const normalizedTradeId = typeof tradeId === 'string' ? tradeId.trim() : ''
  if (!UUID_PATTERN.test(normalizedTradeId)) {
    return validationError('A valid trade ID (UUID) is required.')
  }

  return apiClient.get<TradeDetailResponse>(`${TRADES_ENDPOINT}/${normalizedTradeId}`, {
    ...options,
    validate: isTradeDetailResponse,
    invalidResponseMessage: 'Received an unexpected trade detail response from the server.',
  })
}

export async function createTrade(
  payload: TradeCreateRequest,
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradeDetailResponse>> {
  return apiClient.post<TradeDetailResponse>(TRADES_ENDPOINT, payload, {
    ...options,
    validate: isTradeDetailResponse,
    invalidResponseMessage: 'Received an unexpected created trade response from the server.',
  })
}

export async function updateTrade(
  tradeId: string,
  payload: TradeUpdateRequest,
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradeDetailResponse>> {
  const normalizedTradeId = typeof tradeId === 'string' ? tradeId.trim() : ''
  if (!UUID_PATTERN.test(normalizedTradeId)) {
    return validationError('A valid trade ID (UUID) is required.')
  }

  return apiClient.patch<TradeDetailResponse>(`${TRADES_ENDPOINT}/${normalizedTradeId}`, payload, {
    ...options,
    validate: isTradeDetailResponse,
    invalidResponseMessage: 'Received an unexpected updated trade response from the server.',
  })
}

export async function exportTradesCsv(
  params: TradesExportParams,
  options: ApiRequestOptions = {},
): Promise<ApiResult<ApiBlobResponse>> {
  const built = buildTradesQuery(params)
  if (!built.ok) {
    return built.error
  }

  return apiClient.getBlob(`${TRADES_ENDPOINT}/export?${built.query}`, options)
}

export const tradesApi = {
  getTrades,
  getTradeById,
  createTrade,
  updateTrade,
  exportTradesCsv,
}
