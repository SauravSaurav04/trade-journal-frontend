import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createInitialTradesState,
  createTradesOrchestrator,
  TRADES_SEARCH_MAX_LENGTH,
  type TradesOrchestrator,
  type TradesOrchestratorState,
  type TradesViewSnapshot,
} from '../services/tradesOrchestrator.ts'
import type { DashboardDateRange, TradingAccount } from '../types/dashboard.ts'
import type { TradeSortField } from '../types/trades.ts'

export const SEARCH_DEBOUNCE_MS = 300

export function useTradesData(initialSnapshot?: Partial<TradesViewSnapshot> | null) {
  const snapshotRef = useRef<Partial<TradesViewSnapshot> | null>(initialSnapshot ?? null)
  const orchestratorRef = useRef<TradesOrchestrator | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [state, setState] = useState<TradesOrchestratorState>(() =>
    createInitialTradesState(initialSnapshot),
  )
  const [searchInput, setSearchInput] = useState(initialSnapshot?.search ?? '')

  const clearPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    const orchestrator = createTradesOrchestrator(
      (nextState) => {
        setState(nextState)
      },
      undefined,
      snapshotRef.current,
    )
    orchestratorRef.current = orchestrator
    void orchestrator.loadAccounts()

    return () => {
      clearPendingDebounce()
      orchestrator.dispose()
      if (orchestratorRef.current === orchestrator) {
        orchestratorRef.current = null
      }
    }
  }, [clearPendingDebounce])

  const selectAccount = useCallback((accountId: string) => {
    orchestratorRef.current?.selectAccount(accountId)
  }, [])

  const setDateRange = useCallback((dateRange: DashboardDateRange) => {
    orchestratorRef.current?.setDateRange(dateRange)
  }, [])

  const applyCustomDateRange = useCallback((fromDate: string, toDate: string): boolean => {
    return orchestratorRef.current?.applyCustomDateRange(fromDate, toDate) ?? false
  }, [])

  const handleSearchInputChange = useCallback(
    (rawValue: string) => {
      const clamped = rawValue.slice(0, TRADES_SEARCH_MAX_LENGTH)
      setSearchInput(clamped)
      clearPendingDebounce()

      if (clamped.trim() === '') {
        orchestratorRef.current?.setSearch('')
        return
      }

      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null
        orchestratorRef.current?.setSearch(clamped)
      }, SEARCH_DEBOUNCE_MS)
    },
    [clearPendingDebounce],
  )

  const submitSearchImmediately = useCallback(
    (overrideValue?: string) => {
      clearPendingDebounce()
      const value = (overrideValue ?? searchInput).slice(0, TRADES_SEARCH_MAX_LENGTH)
      if (overrideValue !== undefined) {
        setSearchInput(value)
      }
      orchestratorRef.current?.setSearch(value)
    },
    [clearPendingDebounce, searchInput],
  )

  const clearSearch = useCallback(() => {
    clearPendingDebounce()
    setSearchInput('')
    orchestratorRef.current?.setSearch('')
  }, [clearPendingDebounce])

  const toggleSort = useCallback((field: TradeSortField) => {
    orchestratorRef.current?.toggleSort(field)
  }, [])

  const setPage = useCallback((page: number) => {
    orchestratorRef.current?.setPage(page)
  }, [])

  const setPageSize = useCallback((size: number) => {
    orchestratorRef.current?.setPageSize(size)
  }, [])

  const refresh = useCallback(() => {
    void orchestratorRef.current?.refresh()
  }, [])

  const selectedAccount = useMemo<TradingAccount | null>(() => {
    if (!state.selectedAccountId) {
      return null
    }
    return state.accounts.find((account) => account.id === state.selectedAccountId) ?? null
  }, [state.accounts, state.selectedAccountId])

  return {
    ...state,
    searchInput,
    selectedAccount,
    selectAccount,
    setDateRange,
    applyCustomDateRange,
    handleSearchInputChange,
    submitSearchImmediately,
    clearSearch,
    toggleSort,
    setPage,
    setPageSize,
    refresh,
  }
}
