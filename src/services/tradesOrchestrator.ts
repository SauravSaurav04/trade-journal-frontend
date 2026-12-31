import type { ApiRequestOptions, ApiResult } from '../types/api.ts'
import type {
  DashboardDateRange,
  TradingAccount,
  TradingAccountListResponse,
} from '../types/dashboard.ts'
import type {
  TradeSortDirection,
  TradeSortField,
  TradesPageResponse,
  TradesQueryParams,
} from '../types/trades.ts'
import {
  DEFAULT_DASHBOARD_TIMEZONE,
  type AppliedCustomDateRange,
  type ResourceState,
  type ResourceStatus,
} from './dashboardOrchestrator.ts'
import { tradesApi } from './tradesApi.ts'
import { tradingAccountApi } from './tradingAccountApi.ts'

export const DEFAULT_TRADES_DATE_RANGE: DashboardDateRange = 'ALL_TIME'
export const DEFAULT_TRADES_SORT_BY: TradeSortField = 'TRADE_NUMBER'
export const DEFAULT_TRADES_SORT_DIR: TradeSortDirection = 'DESC'
export const DEFAULT_TRADES_PAGE_SIZE = 10
export const TRADES_PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const
export const TRADES_SEARCH_MAX_LENGTH = 100

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export interface TradesViewSnapshot {
  selectedAccountId: string | null
  dateRange: DashboardDateRange
  timezone: string
  appliedCustomRange: AppliedCustomDateRange | null
  search: string
  sortBy: TradeSortField
  sortDir: TradeSortDirection
  page: number
  size: number
}

export interface TradesOrchestratorState {
  accountsStatus: ResourceStatus
  accounts: TradingAccount[]
  accountsError: string | null
  selectedAccountId: string | null
  dateRange: DashboardDateRange
  timezone: string
  appliedCustomRange: AppliedCustomDateRange | null
  customDateError: string | null
  search: string
  sortBy: TradeSortField
  sortDir: TradeSortDirection
  page: number
  size: number
  trades: ResourceState<TradesPageResponse>
}

export interface TradesApiDependencies {
  getTradingAccounts: (
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<TradingAccountListResponse>>
  getTrades: (
    params: TradesQueryParams,
    options?: ApiRequestOptions,
  ) => Promise<ApiResult<TradesPageResponse>>
}

const DEFAULT_DEPENDENCIES: TradesApiDependencies = {
  getTradingAccounts: tradingAccountApi.getTradingAccounts,
  getTrades: tradesApi.getTrades,
}

export function createInitialTradesState(
  snapshot?: Partial<TradesViewSnapshot> | null,
): TradesOrchestratorState {
  return {
    accountsStatus: 'loading',
    accounts: [],
    accountsError: null,
    selectedAccountId: snapshot?.selectedAccountId ?? null,
    dateRange: snapshot?.dateRange ?? DEFAULT_TRADES_DATE_RANGE,
    timezone: snapshot?.timezone ?? DEFAULT_DASHBOARD_TIMEZONE,
    appliedCustomRange: snapshot?.appliedCustomRange ?? null,
    customDateError: null,
    search: snapshot?.search ?? '',
    sortBy: snapshot?.sortBy ?? DEFAULT_TRADES_SORT_BY,
    sortDir: snapshot?.sortDir ?? DEFAULT_TRADES_SORT_DIR,
    page: snapshot?.page ?? 0,
    size: snapshot?.size ?? DEFAULT_TRADES_PAGE_SIZE,
    trades: { status: 'idle', data: null, error: null },
  }
}

export function selectInitialTradesAccountId(accounts: readonly TradingAccount[]): string | null {
  const firstActive = accounts.find((account) => !account.archived)
  if (firstActive) {
    return firstActive.id
  }
  return accounts[0]?.id ?? null
}

function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value.trim())
  if (!match) {
    return false
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1) {
    return false
  }
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const maxDays = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= maxDays[month - 1]
}

export function computeNextSort(
  currentSortBy: TradeSortField,
  currentSortDir: TradeSortDirection,
  clickedField: TradeSortField,
): { sortBy: TradeSortField; sortDir: TradeSortDirection } {
  if (currentSortBy === clickedField) {
    if (currentSortDir === 'DESC') {
      return {
        sortBy: clickedField,
        sortDir: 'ASC',
      }
    }
    // Third click on an ascending column restores the default sorting (TRADE_NUMBER DESC).
    return {
      sortBy: DEFAULT_TRADES_SORT_BY,
      sortDir: DEFAULT_TRADES_SORT_DIR,
    }
  }
  return {
    sortBy: clickedField,
    sortDir: 'DESC',
  }
}

export function buildTradesPageRangeLabel(
  page: number,
  size: number,
  rowCount: number,
  totalElements: number,
): string {
  if (totalElements === 0 || rowCount === 0) {
    return 'Showing 0 trades'
  }
  const start = page * size + 1
  const end = Math.min(start + rowCount - 1, totalElements)
  const noun = totalElements === 1 ? 'trade' : 'trades'
  return `Showing ${start} – ${end} of ${totalElements} ${noun}`
}

export function getPaginationItems(
  currentPage: number,
  totalPages: number,
): Array<number | 'ellipsis'> {
  if (totalPages <= 0) {
    return []
  }
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index)
  }

  const items: Array<number | 'ellipsis'> = [0]
  const start = Math.max(1, currentPage - 1)
  const end = Math.min(totalPages - 2, currentPage + 1)

  if (start > 1) {
    items.push('ellipsis')
  }
  for (let p = start; p <= end; p += 1) {
    items.push(p)
  }
  if (end < totalPages - 2) {
    items.push('ellipsis')
  }
  items.push(totalPages - 1)
  return items
}

export function buildTradesRequestParams(
  state: TradesOrchestratorState,
): TradesQueryParams | null {
  if (state.accountsStatus !== 'success' || !state.selectedAccountId) {
    return null
  }
  if (state.dateRange === 'CUSTOM' && !state.appliedCustomRange) {
    return null
  }

  const trimmedSearch = state.search.trim()
  return {
    accountId: state.selectedAccountId,
    dateRange: state.dateRange,
    timezone: state.timezone,
    fromDate: state.dateRange === 'CUSTOM' ? state.appliedCustomRange?.fromDate : undefined,
    toDate: state.dateRange === 'CUSTOM' ? state.appliedCustomRange?.toDate : undefined,
    search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
    sortBy: state.sortBy,
    sortDir: state.sortDir,
    page: state.page,
    size: state.size,
  }
}

export interface TradesOrchestrator {
  getState(): TradesOrchestratorState
  loadAccounts(): Promise<void>
  selectAccount(accountId: string): void
  setDateRange(dateRange: DashboardDateRange): void
  applyCustomDateRange(fromDate: string, toDate: string): boolean
  setSearch(search: string): void
  toggleSort(field: TradeSortField): void
  setPage(page: number): void
  setPageSize(size: number): void
  refresh(): Promise<void>
  dispose(): void
}

export function createTradesOrchestrator(
  onStateChange: (state: TradesOrchestratorState) => void,
  dependencies: Partial<TradesApiDependencies> = {},
  initialSnapshot?: Partial<TradesViewSnapshot> | null,
): TradesOrchestrator {
  const deps: TradesApiDependencies = { ...DEFAULT_DEPENDENCIES, ...dependencies }
  let state: TradesOrchestratorState = createInitialTradesState(initialSnapshot)
  let accountsController: AbortController | null = null
  let tradesController: AbortController | null = null
  let accountsRequestSeq = 0
  let tradesRequestSeq = 0
  let disposed = false

  function emit(patch: Partial<TradesOrchestratorState>): void {
    if (disposed) {
      return
    }
    state = { ...state, ...patch }
    onStateChange(state)
  }

  function cancelTradesRequest(): void {
    tradesController?.abort()
    tradesController = null
    tradesRequestSeq += 1
  }

  async function fetchTrades(): Promise<void> {
    const params = buildTradesRequestParams(state)
    if (!params) {
      cancelTradesRequest()
      if (state.accountsStatus === 'success' && !state.selectedAccountId) {
        emit({ trades: { status: 'idle', data: null, error: null } })
      }
      return
    }

    cancelTradesRequest()
    const controller = new AbortController()
    tradesController = controller
    const seq = tradesRequestSeq

    emit({ trades: { status: 'loading', data: null, error: null } })

    const result = await deps.getTrades(params, { signal: controller.signal })
    if (disposed || controller.signal.aborted || seq !== tradesRequestSeq) {
      return
    }
    tradesController = null

    if (!result.ok) {
      if (result.code === 'ABORTED') {
        return
      }
      emit({ trades: { status: 'error', data: null, error: result.message } })
      return
    }

    emit({ trades: { status: 'success', data: result.data, error: null } })
  }

  async function loadAccounts(): Promise<void> {
    accountsController?.abort()
    const controller = new AbortController()
    accountsController = controller
    accountsRequestSeq += 1
    const seq = accountsRequestSeq

    emit({
      accountsStatus: 'loading',
      accountsError: null,
      trades: { status: 'loading', data: null, error: null },
    })

    const result = await deps.getTradingAccounts({ signal: controller.signal })
    if (disposed || controller.signal.aborted || seq !== accountsRequestSeq) {
      return
    }
    accountsController = null

    if (!result.ok) {
      if (result.code === 'ABORTED') {
        return
      }
      emit({
        accountsStatus: 'error',
        accountsError: result.message,
        trades: { status: 'idle', data: null, error: null },
      })
      return
    }

    const loaded = result.data.accounts
    const nextAccountId =
      state.selectedAccountId && loaded.some((acc) => acc.id === state.selectedAccountId)
        ? state.selectedAccountId
        : selectInitialTradesAccountId(loaded)

    emit({
      accountsStatus: 'success',
      accounts: loaded,
      accountsError: null,
      selectedAccountId: nextAccountId,
    })

    await fetchTrades()
  }

  return {
    getState: () => state,
    loadAccounts,

    selectAccount(accountId: string) {
      if (accountId === state.selectedAccountId) {
        return
      }
      emit({
        selectedAccountId: accountId,
        page: 0,
      })
      void fetchTrades()
    },

    setDateRange(dateRange: DashboardDateRange) {
      if (dateRange === 'CUSTOM') {
        emit({
          dateRange,
          customDateError: null,
        })
        if (state.appliedCustomRange) {
          emit({ page: 0 })
          void fetchTrades()
        } else {
          cancelTradesRequest()
        }
        return
      }
      emit({
        dateRange,
        appliedCustomRange: null,
        customDateError: null,
        page: 0,
      })
      void fetchTrades()
    },

    applyCustomDateRange(fromDate: string, toDate: string): boolean {
      const trimmedFrom = fromDate.trim()
      const trimmedTo = toDate.trim()
      if (!trimmedFrom || !trimmedTo) {
        emit({ customDateError: 'Please select both From and To dates.' })
        return false
      }
      if (!isValidIsoDate(trimmedFrom) || !isValidIsoDate(trimmedTo)) {
        emit({ customDateError: 'Please enter valid dates.' })
        return false
      }
      if (trimmedFrom > trimmedTo) {
        emit({ customDateError: 'From date must be on or before To date.' })
        return false
      }
      emit({
        dateRange: 'CUSTOM',
        appliedCustomRange: { fromDate: trimmedFrom, toDate: trimmedTo },
        customDateError: null,
        page: 0,
      })
      void fetchTrades()
      return true
    },

    setSearch(search: string) {
      const normalized = search.trim()
      if (normalized.length > TRADES_SEARCH_MAX_LENGTH) {
        return
      }
      if (normalized === state.search.trim()) {
        return
      }
      emit({
        search: normalized,
        page: 0,
      })
      void fetchTrades()
    },

    toggleSort(field: TradeSortField) {
      const next = computeNextSort(state.sortBy, state.sortDir, field)
      emit({
        sortBy: next.sortBy,
        sortDir: next.sortDir,
        page: 0,
      })
      void fetchTrades()
    },

    setPage(page: number) {
      if (!Number.isInteger(page) || page < 0) {
        return
      }
      const totalPages = state.trades.data?.totalPages
      if (totalPages !== undefined && totalPages > 0 && page >= totalPages) {
        return
      }
      if (page === state.page) {
        return
      }
      emit({ page })
      void fetchTrades()
    },

    setPageSize(size: number) {
      if (!Number.isInteger(size) || size < 1 || size > 100 || size === state.size) {
        return
      }
      emit({
        size,
        page: 0,
      })
      void fetchTrades()
    },

    async refresh() {
      if (state.accountsStatus !== 'success') {
        await loadAccounts()
        return
      }
      await fetchTrades()
    },

    dispose() {
      disposed = true
      accountsController?.abort()
      tradesController?.abort()
    },
  }
}
