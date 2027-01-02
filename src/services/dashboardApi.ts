import type { ApiErrorResult, ApiRequestOptions, ApiResult } from '../types/api.ts'
import type {
  AssetClass,
  DashboardDateRange,
  DashboardQueryParams,
  DashboardSummaryResponse,
  PerformanceSummary,
  PnlCurvePoint,
  PnlCurveResponse,
  RecentTradeItem,
  RecentTradesResponse,
  ResolvedDashboardPeriod,
  TradeOutcomesResponse,
  TradePnlCurveItem,
  TradePnlCurveResponse,
  TradeSide,
  TradeStatus,
} from '../types/dashboard.ts'
import { apiClient, isRecord } from './apiClient.ts'

const DASHBOARD_SUMMARY_ENDPOINT = '/api/v1/dashboard/summary'
const DASHBOARD_PNL_CURVE_ENDPOINT = '/api/v1/dashboard/pnl-curve'
const DASHBOARD_TRADE_PNL_CURVE_ENDPOINT = '/api/v1/dashboard/trade-pnl-curve'
const DASHBOARD_TRADE_OUTCOMES_ENDPOINT = '/api/v1/dashboard/trade-outcomes'
const DASHBOARD_RECENT_TRADES_ENDPOINT = '/api/v1/dashboard/recent-trades'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DECIMAL_STRING_PATTERN = /^-?\d+(?:\.\d+)?$/
const NON_NEGATIVE_SCALE_4_DECIMAL_PATTERN = /^\d+\.\d{4}$/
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

function isNullableNonNegativeScale4DecimalString(value: unknown): value is string | null {
  return (
    value === null ||
    (typeof value === 'string' && NON_NEGATIVE_SCALE_4_DECIMAL_PATTERN.test(value))
  )
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 1
}

function isDashboardDateRange(value: unknown): value is DashboardDateRange {
  return typeof value === 'string' && VALID_DATE_RANGES.has(value as DashboardDateRange)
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
  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]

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

function buildAccountIdQuery(
  accountId: string,
): { ok: true; query: string } | { ok: false; error: ApiErrorResult } {
  const normalizedAccountId = typeof accountId === 'string' ? accountId.trim() : ''
  if (!UUID_PATTERN.test(normalizedAccountId)) {
    return {
      ok: false,
      error: validationError('A valid trading account ID (UUID) is required.'),
    }
  }

  const searchParams = new URLSearchParams()
  searchParams.set('accountId', normalizedAccountId)
  return { ok: true, query: searchParams.toString() }
}

function buildDashboardQuery(
  params: DashboardQueryParams,
): { ok: true; query: string } | { ok: false; error: ApiErrorResult } {
  const normalizedAccountId = typeof params.accountId === 'string' ? params.accountId.trim() : ''
  if (!UUID_PATTERN.test(normalizedAccountId)) {
    return {
      ok: false,
      error: validationError('A valid trading account ID (UUID) is required.'),
    }
  }

  const dateRange = params.dateRange
  if (dateRange !== undefined && !isDashboardDateRange(dateRange)) {
    return {
      ok: false,
      error: validationError('Invalid dashboard date range.'),
    }
  }

  const fromDate = normalizeOptionalString(params.fromDate)
  const toDate = normalizeOptionalString(params.toDate)
  const timezone = normalizeOptionalString(params.timezone)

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

  return { ok: true, query: searchParams.toString() }
}

function isResolvedDashboardPeriod(value: unknown): value is ResolvedDashboardPeriod {
  if (!isRecord(value)) {
    return false
  }

  return (
    isDashboardDateRange(value.dateRange) &&
    isNonEmptyString(value.timezone) &&
    isNullableString(value.from) &&
    isNullableString(value.to)
  )
}

function isPerformanceSummary(value: unknown): value is PerformanceSummary {
  if (!isRecord(value)) {
    return false
  }

  return (
    isDecimalString(value.startingBalance) &&
    isDecimalString(value.endingBalance) &&
    isNullableDecimalString(value.expectancy) &&
    isNullableDecimalString(value.returnPercent) &&
    isDecimalString(value.maxDrawdownAmount) &&
    isNullableDecimalString(value.maxDrawdownPercent)
  )
}

export function isDashboardSummaryResponse(
  value: unknown,
): value is DashboardSummaryResponse {
  if (!isRecord(value)) {
    return false
  }

  return (
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.currency) &&
    isResolvedDashboardPeriod(value.period) &&
    isDecimalString(value.netPnl) &&
    isDecimalString(value.grossPnl) &&
    isDecimalString(value.totalFees) &&
    isDecimalString(value.totalSwapFees) &&
    isNullableDecimalString(value.winRate) &&
    isNullableDecimalString(value.riskRewardRatio) &&
    isNullableDecimalString(value.profitFactor) &&
    typeof value.profitFactorInfinite === 'boolean' &&
    isNonNegativeInteger(value.totalTrades) &&
    isNonNegativeInteger(value.totalClosedTrades) &&
    isNonNegativeInteger(value.openTradesCount) &&
    isPerformanceSummary(value.performance)
  )
}

function isPnlCurvePoint(value: unknown): value is PnlCurvePoint {
  if (!isRecord(value)) {
    return false
  }

  return (
    isNonEmptyString(value.date) &&
    isNonNegativeInteger(value.tradeCount) &&
    isDecimalString(value.dailyNetPnl) &&
    isDecimalString(value.cumulativeNetPnl) &&
    isDecimalString(value.equity)
  )
}

export function isPnlCurveResponse(value: unknown): value is PnlCurveResponse {
  if (!isRecord(value) || !Array.isArray(value.points)) {
    return false
  }

  return (
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.currency) &&
    isResolvedDashboardPeriod(value.period) &&
    isDecimalString(value.startingBalance) &&
    isDecimalString(value.endingBalance) &&
    value.points.every(isPnlCurvePoint)
  )
}

function isTradePnlCurveItem(value: unknown): value is TradePnlCurveItem {
  if (!isRecord(value)) {
    return false
  }

  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.instrument) &&
    isDecimalString(value.netPnl) &&
    isNullableString(value.closedAt)
  )
}

export function isTradePnlCurveResponse(value: unknown): value is TradePnlCurveResponse {
  if (!isRecord(value) || !Array.isArray(value.trades)) {
    return false
  }

  return (
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.currency) &&
    isResolvedDashboardPeriod(value.period) &&
    value.trades.every(isTradePnlCurveItem)
  )
}

export function isTradeOutcomesResponse(value: unknown): value is TradeOutcomesResponse {
  if (!isRecord(value)) {
    return false
  }

  return (
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.currency) &&
    isResolvedDashboardPeriod(value.period) &&
    isNonNegativeInteger(value.totalClosedTrades) &&
    isNonNegativeInteger(value.wins) &&
    isNonNegativeInteger(value.losses) &&
    isNonNegativeInteger(value.breakEven) &&
    isNullableDecimalString(value.winPercent) &&
    isNullableDecimalString(value.lossPercent) &&
    isNullableDecimalString(value.breakEvenPercent) &&
    isNullableDecimalString(value.averageWin) &&
    isNullableDecimalString(value.averageLoss) &&
    isDecimalString(value.grossProfit) &&
    isDecimalString(value.grossLoss)
  )
}

function isAssetClass(value: unknown): value is AssetClass {
  return typeof value === 'string' && VALID_ASSET_CLASSES.has(value as AssetClass)
}

function isTradeSide(value: unknown): value is TradeSide {
  return typeof value === 'string' && VALID_TRADE_SIDES.has(value as TradeSide)
}

function isTradeStatus(value: unknown): value is TradeStatus {
  return typeof value === 'string' && VALID_TRADE_STATUSES.has(value as TradeStatus)
}

function isRecentTradeItem(value: unknown): value is RecentTradeItem {
  if (!isRecord(value)) {
    return false
  }

  return (
    isNonEmptyString(value.id) &&
    isPositiveInteger(value.tradeNumber) &&
    isNonEmptyString(value.instrument) &&
    isAssetClass(value.assetClass) &&
    isTradeSide(value.side) &&
    isTradeStatus(value.status) &&
    isNullableString(value.strategyId) &&
    isNullableString(value.strategyName) &&
    isNullableDecimalString(value.entryPrice) &&
    isNullableDecimalString(value.exitPrice) &&
    isDecimalString(value.quantity) &&
    isNullableDecimalString(value.fees) &&
    isNullableDecimalString(value.swapFee) &&
    isNullableNonNegativeScale4DecimalString(value.plannedRisk) &&
    isNullableDecimalString(value.netPnl) &&
    isNullableDecimalString(value.rMultiple) &&
    isNullableString(value.openedAt) &&
    isNullableString(value.closedAt)
  )
}

export function isRecentTradesResponse(value: unknown): value is RecentTradesResponse {
  if (!isRecord(value) || !Array.isArray(value.trades)) {
    return false
  }

  return (
    isNonEmptyString(value.accountId) &&
    isNonEmptyString(value.currency) &&
    value.trades.every(isRecentTradeItem)
  )
}

/**
 * Fetches dashboard KPI and performance summary metrics (CLOSED trades only).
 */
export async function getDashboardSummary(
  params: DashboardQueryParams,
  options: ApiRequestOptions = {},
): Promise<ApiResult<DashboardSummaryResponse>> {
  const built = buildDashboardQuery(params)
  if (!built.ok) {
    return built.error
  }

  return apiClient.get<DashboardSummaryResponse>(`${DASHBOARD_SUMMARY_ENDPOINT}?${built.query}`, {
    ...options,
    validate: isDashboardSummaryResponse,
    invalidResponseMessage: 'Received an unexpected dashboard summary response from the server.',
  })
}

/**
 * Fetches daily P&L curve and equity progression points (CLOSED trades only).
 */
export async function getDashboardPnlCurve(
  params: DashboardQueryParams,
  options: ApiRequestOptions = {},
): Promise<ApiResult<PnlCurveResponse>> {
  const built = buildDashboardQuery(params)
  if (!built.ok) {
    return built.error
  }

  return apiClient.get<PnlCurveResponse>(`${DASHBOARD_PNL_CURVE_ENDPOINT}?${built.query}`, {
    ...options,
    validate: isPnlCurveResponse,
    invalidResponseMessage: 'Received an unexpected P&L curve response from the server.',
  })
}

/**
 * Fetches individual CLOSED trade realized net P&L points ordered by closedAt ASC, id ASC.
 */
export async function getDashboardTradePnlCurve(
  params: DashboardQueryParams,
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradePnlCurveResponse>> {
  const built = buildDashboardQuery(params)
  if (!built.ok) {
    return built.error
  }

  return apiClient.get<TradePnlCurveResponse>(
    `${DASHBOARD_TRADE_PNL_CURVE_ENDPOINT}?${built.query}`,
    {
      ...options,
      validate: isTradePnlCurveResponse,
      invalidResponseMessage:
        'Received an unexpected trade P&L curve response from the server.',
    },
  )
}

/**
 * Fetches trade outcome distribution metrics (CLOSED trades only).
 */
export async function getDashboardTradeOutcomes(
  params: DashboardQueryParams,
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradeOutcomesResponse>> {
  const built = buildDashboardQuery(params)
  if (!built.ok) {
    return built.error
  }

  return apiClient.get<TradeOutcomesResponse>(
    `${DASHBOARD_TRADE_OUTCOMES_ENDPOINT}?${built.query}`,
    {
      ...options,
      validate: isTradeOutcomesResponse,
      invalidResponseMessage: 'Received an unexpected trade outcomes response from the server.',
    },
  )
}

/**
 * Fetches the latest trades for the selected account (up to 5 OPEN and CLOSED trades,
 * not filtered by date range).
 */
export async function getDashboardRecentTrades(
  accountId: string,
  options: ApiRequestOptions = {},
): Promise<ApiResult<RecentTradesResponse>> {
  const built = buildAccountIdQuery(accountId)
  if (!built.ok) {
    return built.error
  }

  return apiClient.get<RecentTradesResponse>(`${DASHBOARD_RECENT_TRADES_ENDPOINT}?${built.query}`, {
    ...options,
    validate: isRecentTradesResponse,
    invalidResponseMessage: 'Received an unexpected recent trades response from the server.',
  })
}

export const dashboardApi = {
  getSummary: getDashboardSummary,
  getPnlCurve: getDashboardPnlCurve,
  getTradePnlCurve: getDashboardTradePnlCurve,
  getTradeOutcomes: getDashboardTradeOutcomes,
  getRecentTrades: getDashboardRecentTrades,
}
