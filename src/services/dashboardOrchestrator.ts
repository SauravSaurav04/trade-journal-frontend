import type { ApiRequestOptions, ApiResult } from '../types/api.ts'
import type {
  DashboardDateRange,
  DashboardQueryParams,
  DashboardSummaryResponse,
  PnlCurveResponse,
  RecentTradesResponse,
  TradeOutcomesResponse,
  TradePnlCurveResponse,
  TradingAccount,
  TradingAccountListResponse,
} from '../types/dashboard.ts'
import { dashboardApi } from './dashboardApi.ts'
import { tradingAccountApi } from './tradingAccountApi.ts'

export type ResourceStatus = 'idle' | 'loading' | 'success' | 'error'

export interface ResourceState<T> {
  status: ResourceStatus
  data: T | null
  error: string | null
}

export interface AppliedCustomDateRange {
  fromDate: string
  toDate: string
}

export interface DashboardDateRangeOption {
  value: DashboardDateRange
  label: string
}

export const DEFAULT_DASHBOARD_DATE_RANGE: DashboardDateRange = 'ALL_TIME'
export const DEFAULT_DASHBOARD_TIMEZONE = 'UTC'

export const DASHBOARD_DATE_RANGE_OPTIONS: readonly DashboardDateRangeOption[] = [
  { value: 'TODAY', label: 'Today' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'LAST_7_DAYS', label: 'Last 7 Days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 Days' },
  { value: 'LAST_90_DAYS', label: 'Last 90 Days' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'LAST_MONTH', label: 'Last Month' },
  { value: 'THIS_YEAR', label: 'This Year' },
  { value: 'ALL_TIME', label: 'All Time' },
  { value: 'CUSTOM', label: 'Custom Range' },
] as const

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export interface DashboardOrchestratorState {
  accountsStatus: ResourceStatus
  accounts: TradingAccount[]
  accountsError: string | null
  selectedAccountId: string | null
  dateRange: DashboardDateRange
  timezone: string
  appliedCustomRange: AppliedCustomDateRange | null
  customDateError: string | null
  summary: ResourceState<DashboardSummaryResponse>
  pnlCurve: ResourceState<PnlCurveResponse>
  tradePnlCurve: ResourceState<TradePnlCurveResponse>
  tradeOutcomes: ResourceState<TradeOutcomesResponse>
  recentTrades: ResourceState<RecentTradesResponse>
}

export interface DashboardEmptyStates {
  noAccounts: boolean
  onlyArchivedAccounts: boolean
  noTradesInPeriod: boolean
  emptyPnlPoints: boolean
  emptyTradePnlCurve: boolean
  emptyRecentTrades: boolean
  hasNullKpis: boolean
}

export interface DashboardApiDependencies {
  getTradingAccounts: (
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<TradingAccountListResponse>>
  getSummary: (
    params: DashboardQueryParams,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<DashboardSummaryResponse>>
  getPnlCurve: (
    params: DashboardQueryParams,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<PnlCurveResponse>>
  getTradePnlCurve: (
    params: DashboardQueryParams,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<TradePnlCurveResponse>>
  getTradeOutcomes: (
    params: DashboardQueryParams,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<TradeOutcomesResponse>>
  getRecentTrades: (
    accountId: string,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<RecentTradesResponse>>
}

const DEFAULT_DEPENDENCIES: DashboardApiDependencies = {
  getTradingAccounts: tradingAccountApi.getTradingAccounts,
  getSummary: dashboardApi.getSummary,
  getPnlCurve: dashboardApi.getPnlCurve,
  getTradePnlCurve: dashboardApi.getTradePnlCurve,
  getTradeOutcomes: dashboardApi.getTradeOutcomes,
  getRecentTrades: dashboardApi.getRecentTrades,
}

function createIdleResource<T>(): ResourceState<T> {
  return { status: 'idle', data: null, error: null }
}

function createLoadingResource<T>(): ResourceState<T> {
  return { status: 'loading', data: null, error: null }
}

export function createInitialDashboardState(): DashboardOrchestratorState {
  return {
    accountsStatus: 'idle',
    accounts: [],
    accountsError: null,
    selectedAccountId: null,
    dateRange: DEFAULT_DASHBOARD_DATE_RANGE,
    timezone: DEFAULT_DASHBOARD_TIMEZONE,
    appliedCustomRange: null,
    customDateError: null,
    summary: createIdleResource<DashboardSummaryResponse>(),
    pnlCurve: createIdleResource<PnlCurveResponse>(),
    tradePnlCurve: createIdleResource<TradePnlCurveResponse>(),
    tradeOutcomes: createIdleResource<TradeOutcomesResponse>(),
    recentTrades: createIdleResource<RecentTradesResponse>(),
  }
}

/**
 * Selects the default account from backend-ordered trading accounts:
 * 1. First active (non-archived) account.
 * 2. Fallback to the first archived account if no active account exists.
 * 3. null when no accounts exist.
 */
export function selectDefaultAccountId(accounts: readonly TradingAccount[]): string | null {
  if (accounts.length === 0) {
    return null
  }
  const firstActive = accounts.find((account) => !account.archived)
  return (firstActive ?? accounts[0]).id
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

/**
 * Validates custom date range bounds without computing backend reporting boundaries.
 * Returns a safe user-facing message when invalid, or null when valid.
 */
export function validateCustomDateBounds(fromDate: string, toDate: string): string | null {
  const trimmedFrom = fromDate.trim()
  const trimmedTo = toDate.trim()

  if (!trimmedFrom || !trimmedTo) {
    return 'Please select both a start date and an end date.'
  }

  if (!isValidIsoCalendarDate(trimmedFrom) || !isValidIsoCalendarDate(trimmedTo)) {
    return 'Dates must use valid YYYY-MM-DD calendar dates.'
  }

  if (trimmedFrom > trimmedTo) {
    return 'Start date must be on or before the end date.'
  }

  return null
}

export function computeDashboardEmptyStates(
  state: DashboardOrchestratorState,
): DashboardEmptyStates {
  const noAccounts = state.accountsStatus === 'success' && state.accounts.length === 0
  const onlyArchivedAccounts =
    state.accountsStatus === 'success' &&
    state.accounts.length > 0 &&
    state.accounts.every((account) => account.archived)

  const noTradesInPeriod =
    state.summary.status === 'success' &&
    state.summary.data !== null &&
    state.summary.data.totalClosedTrades === 0

  const emptyPnlPoints =
    state.pnlCurve.status === 'success' &&
    state.pnlCurve.data !== null &&
    state.pnlCurve.data.points.length === 0

  const emptyTradePnlCurve =
    state.tradePnlCurve.status === 'success' &&
    state.tradePnlCurve.data !== null &&
    state.tradePnlCurve.data.trades.length === 0

  const emptyRecentTrades =
    state.recentTrades.status === 'success' &&
    state.recentTrades.data !== null &&
    state.recentTrades.data.trades.length === 0

  const hasNullKpis =
    state.summary.status === 'success' &&
    state.summary.data !== null &&
    (state.summary.data.winRate === null ||
      state.summary.data.riskRewardRatio === null ||
      state.summary.data.profitFactor === null)

  return {
    noAccounts,
    onlyArchivedAccounts,
    noTradesInPeriod,
    emptyPnlPoints,
    emptyTradePnlCurve,
    emptyRecentTrades,
    hasNullKpis,
  }
}

export function dedupeErrorMessages(errors: ReadonlyArray<string | null | undefined>): string[] {
  const seen = new Set<string>()
  const unique: string[] = []
  for (const error of errors) {
    if (!error) {
      continue
    }
    const trimmed = error.trim()
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed)
      unique.push(trimmed)
    }
  }
  return unique
}

function buildPeriodParams(state: DashboardOrchestratorState): DashboardQueryParams | null {
  if (!state.selectedAccountId) {
    return null
  }

  if (state.dateRange === 'CUSTOM') {
    if (!state.appliedCustomRange) {
      return null
    }
    return {
      accountId: state.selectedAccountId,
      dateRange: 'CUSTOM',
      timezone: state.timezone,
      fromDate: state.appliedCustomRange.fromDate,
      toDate: state.appliedCustomRange.toDate,
    }
  }

  return {
    accountId: state.selectedAccountId,
    dateRange: state.dateRange,
    timezone: state.timezone,
  }
}

export interface DashboardOrchestrator {
  getState: () => DashboardOrchestratorState
  loadAccounts: () => Promise<void>
  selectAccount: (accountId: string) => void
  setDateRange: (dateRange: DashboardDateRange) => void
  setTimezone: (timezone: string) => void
  applyCustomDateRange: (fromDate: string, toDate: string) => boolean
  refreshAll: () => Promise<void>
  dispose: () => void
}

/**
 * Coordinates trading account loading and dashboard resource fetching with:
 * - Account-first sequencing (no dashboard API calls before an account is selected).
 * - Concurrent loading of summary, P&L curve, trade outcomes, and recent trades.
 * - Independent AbortControllers so date changes never abort or reload recent trades.
 * - Sequence counters so stale responses never overwrite the latest selection.
 */
export function createDashboardOrchestrator(
  onStateChange: (nextState: DashboardOrchestratorState) => void,
  deps: DashboardApiDependencies = DEFAULT_DEPENDENCIES,
): DashboardOrchestrator {
  let state: DashboardOrchestratorState = createInitialDashboardState()
  let disposed = false

  let accountsSeq = 0
  let periodSeq = 0
  let recentTradesSeq = 0

  let accountsController: AbortController | null = null
  let periodController: AbortController | null = null
  let recentTradesController: AbortController | null = null

  const updateState = (partial: Partial<DashboardOrchestratorState>) => {
    if (disposed) {
      return
    }
    state = { ...state, ...partial }
    onStateChange(state)
  }

  const abortPeriodRequests = () => {
    periodSeq += 1
    if (periodController) {
      periodController.abort()
      periodController = null
    }
  }

  const abortRecentTradesRequest = () => {
    recentTradesSeq += 1
    if (recentTradesController) {
      recentTradesController.abort()
      recentTradesController = null
    }
  }

  const abortAllRequests = () => {
    accountsSeq += 1
    if (accountsController) {
      accountsController.abort()
      accountsController = null
    }
    abortPeriodRequests()
    abortRecentTradesRequest()
  }

  const loadPeriodResources = (): Promise<void> => {
    abortPeriodRequests()

    const params = buildPeriodParams(state)
    if (!params) {
      updateState({
        summary: createIdleResource<DashboardSummaryResponse>(),
        pnlCurve: createIdleResource<PnlCurveResponse>(),
        tradePnlCurve: createIdleResource<TradePnlCurveResponse>(),
        tradeOutcomes: createIdleResource<TradeOutcomesResponse>(),
      })
      return Promise.resolve()
    }

    const requestId = periodSeq
    const controller = new AbortController()
    periodController = controller

    updateState({
      summary: createLoadingResource<DashboardSummaryResponse>(),
      pnlCurve: createLoadingResource<PnlCurveResponse>(),
      tradePnlCurve: createLoadingResource<TradePnlCurveResponse>(),
      tradeOutcomes: createLoadingResource<TradeOutcomesResponse>(),
    })

    const isCurrent = () => !disposed && requestId === periodSeq

    const summaryTask = deps.getSummary(params, { signal: controller.signal }).then((result) => {
      if (!isCurrent() || (!result.ok && result.code === 'ABORTED')) {
        return
      }
      if (result.ok) {
        updateState({ summary: { status: 'success', data: result.data, error: null } })
      } else {
        updateState({ summary: { status: 'error', data: null, error: result.message } })
      }
    })

    const pnlCurveTask = deps.getPnlCurve(params, { signal: controller.signal }).then((result) => {
      if (!isCurrent() || (!result.ok && result.code === 'ABORTED')) {
        return
      }
      if (result.ok) {
        updateState({ pnlCurve: { status: 'success', data: result.data, error: null } })
      } else {
        updateState({ pnlCurve: { status: 'error', data: null, error: result.message } })
      }
    })

    const tradePnlCurveTask = deps
      .getTradePnlCurve(params, { signal: controller.signal })
      .then((result) => {
        if (!isCurrent() || (!result.ok && result.code === 'ABORTED')) {
          return
        }
        if (result.ok) {
          updateState({ tradePnlCurve: { status: 'success', data: result.data, error: null } })
        } else {
          updateState({ tradePnlCurve: { status: 'error', data: null, error: result.message } })
        }
      })

    const tradeOutcomesTask = deps
      .getTradeOutcomes(params, { signal: controller.signal })
      .then((result) => {
        if (!isCurrent() || (!result.ok && result.code === 'ABORTED')) {
          return
        }
        if (result.ok) {
          updateState({ tradeOutcomes: { status: 'success', data: result.data, error: null } })
        } else {
          updateState({ tradeOutcomes: { status: 'error', data: null, error: result.message } })
        }
      })

    return Promise.all([summaryTask, pnlCurveTask, tradePnlCurveTask, tradeOutcomesTask]).then(
      () => undefined,
    )
  }

  const loadRecentTradesResource = (): Promise<void> => {
    abortRecentTradesRequest()

    const accountId = state.selectedAccountId
    if (!accountId) {
      updateState({ recentTrades: createIdleResource<RecentTradesResponse>() })
      return Promise.resolve()
    }

    const requestId = recentTradesSeq
    const controller = new AbortController()
    recentTradesController = controller

    updateState({ recentTrades: createLoadingResource<RecentTradesResponse>() })

    const isCurrent = () => !disposed && requestId === recentTradesSeq

    return deps.getRecentTrades(accountId, { signal: controller.signal }).then((result) => {
      if (!isCurrent() || (!result.ok && result.code === 'ABORTED')) {
        return
      }
      if (result.ok) {
        updateState({ recentTrades: { status: 'success', data: result.data, error: null } })
      } else {
        updateState({ recentTrades: { status: 'error', data: null, error: result.message } })
      }
    })
  }

  const loadAllAccountResources = (): Promise<void> => {
    return Promise.all([loadPeriodResources(), loadRecentTradesResource()]).then(() => undefined)
  }

  const loadAccounts = async (): Promise<void> => {
    abortAllRequests()

    const requestId = accountsSeq
    const controller = new AbortController()
    accountsController = controller

    updateState({
      accountsStatus: 'loading',
      accountsError: null,
      selectedAccountId: null,
      summary: createIdleResource<DashboardSummaryResponse>(),
      pnlCurve: createIdleResource<PnlCurveResponse>(),
      tradePnlCurve: createIdleResource<TradePnlCurveResponse>(),
      tradeOutcomes: createIdleResource<TradeOutcomesResponse>(),
      recentTrades: createIdleResource<RecentTradesResponse>(),
    })

    const result = await deps.getTradingAccounts({ signal: controller.signal })

    if (disposed || requestId !== accountsSeq) {
      return
    }
    if (!result.ok && result.code === 'ABORTED') {
      return
    }

    if (!result.ok) {
      updateState({
        accountsStatus: 'error',
        accounts: [],
        accountsError: result.message,
        selectedAccountId: null,
      })
      return
    }

    const accounts = result.data.accounts
    const defaultAccountId = selectDefaultAccountId(accounts)

    updateState({
      accountsStatus: 'success',
      accounts,
      accountsError: null,
      selectedAccountId: defaultAccountId,
    })

    if (defaultAccountId) {
      await loadAllAccountResources()
    }
  }

  const selectAccount = (accountId: string): void => {
    if (disposed) {
      return
    }
    if (accountId === state.selectedAccountId) {
      return
    }
    const exists = state.accounts.some((account) => account.id === accountId)
    if (!exists) {
      return
    }

    updateState({ selectedAccountId: accountId })
    void loadAllAccountResources()
  }

  const setDateRange = (dateRange: DashboardDateRange): void => {
    if (disposed || dateRange === state.dateRange) {
      return
    }

    if (dateRange === 'CUSTOM') {
      abortPeriodRequests()
      updateState({
        dateRange: 'CUSTOM',
        customDateError: null,
      })
      if (state.appliedCustomRange) {
        void loadPeriodResources()
      } else {
        updateState({
          summary: createIdleResource<DashboardSummaryResponse>(),
          pnlCurve: createIdleResource<PnlCurveResponse>(),
          tradePnlCurve: createIdleResource<TradePnlCurveResponse>(),
          tradeOutcomes: createIdleResource<TradeOutcomesResponse>(),
        })
      }
      return
    }

    updateState({
      dateRange,
      appliedCustomRange: null,
      customDateError: null,
    })

    if (state.selectedAccountId) {
      void loadPeriodResources()
    }
  }

  const setTimezone = (timezone: string): void => {
    if (disposed) {
      return
    }
    const trimmed = timezone.trim()
    if (!trimmed || trimmed === state.timezone) {
      return
    }

    updateState({ timezone: trimmed })
    if (state.selectedAccountId) {
      void loadPeriodResources()
    }
  }

  const applyCustomDateRange = (fromDate: string, toDate: string): boolean => {
    if (disposed) {
      return false
    }

    const validationError = validateCustomDateBounds(fromDate, toDate)
    if (validationError) {
      updateState({ customDateError: validationError })
      return false
    }

    const nextRange: AppliedCustomDateRange = {
      fromDate: fromDate.trim(),
      toDate: toDate.trim(),
    }

    const isUnchanged =
      state.dateRange === 'CUSTOM' &&
      state.appliedCustomRange?.fromDate === nextRange.fromDate &&
      state.appliedCustomRange?.toDate === nextRange.toDate

    updateState({
      dateRange: 'CUSTOM',
      appliedCustomRange: nextRange,
      customDateError: null,
    })

    if (!isUnchanged && state.selectedAccountId) {
      void loadPeriodResources()
    }

    return true
  }

  const refreshAll = async (): Promise<void> => {
    if (disposed) {
      return
    }
    if (state.accountsStatus !== 'success' || !state.selectedAccountId) {
      await loadAccounts()
      return
    }
    await loadAllAccountResources()
  }

  const dispose = (): void => {
    disposed = true
    abortAllRequests()
  }

  return {
    getState: () => state,
    loadAccounts,
    selectAccount,
    setDateRange,
    setTimezone,
    applyCustomDateRange,
    refreshAll,
    dispose,
  }
}
