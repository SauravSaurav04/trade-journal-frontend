import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  computeDashboardEmptyStates,
  createDashboardOrchestrator,
  createInitialDashboardState,
  dedupeErrorMessages,
  type DashboardOrchestrator,
  type DashboardOrchestratorState,
} from '../services/dashboardOrchestrator.ts'
import type { DashboardDateRange, TradingAccount } from '../types/dashboard.ts'

/**
 * Centralized React hook managing trading account selection, date range/timezone
 * query state, and concurrent dashboard resource loading with cancellation.
 */
export function useDashboardData() {
  const orchestratorRef = useRef<DashboardOrchestrator | null>(null)
  const [state, setState] = useState<DashboardOrchestratorState>(createInitialDashboardState)

  useEffect(() => {
    const orchestrator = createDashboardOrchestrator((nextState) => {
      setState(nextState)
    })
    orchestratorRef.current = orchestrator
    void orchestrator.loadAccounts()

    return () => {
      orchestrator.dispose()
      if (orchestratorRef.current === orchestrator) {
        orchestratorRef.current = null
      }
    }
  }, [])

  const selectAccount = useCallback((accountId: string) => {
    orchestratorRef.current?.selectAccount(accountId)
  }, [])

  const setDateRange = useCallback((dateRange: DashboardDateRange) => {
    orchestratorRef.current?.setDateRange(dateRange)
  }, [])

  const setTimezone = useCallback((timezone: string) => {
    orchestratorRef.current?.setTimezone(timezone)
  }, [])

  const applyCustomDateRange = useCallback((fromDate: string, toDate: string): boolean => {
    return orchestratorRef.current?.applyCustomDateRange(fromDate, toDate) ?? false
  }, [])

  const refreshAll = useCallback(() => {
    void orchestratorRef.current?.refreshAll()
  }, [])

  const selectedAccount = useMemo<TradingAccount | null>(() => {
    if (!state.selectedAccountId) {
      return null
    }
    return state.accounts.find((account) => account.id === state.selectedAccountId) ?? null
  }, [state.accounts, state.selectedAccountId])

  const emptyStates = useMemo(() => computeDashboardEmptyStates(state), [state])

  const aggregatedErrors = useMemo(
    () =>
      dedupeErrorMessages([
        state.summary.error,
        state.pnlCurve.error,
        state.tradePnlCurve.error,
        state.tradeOutcomes.error,
        state.recentTrades.error,
      ]),
    [
      state.summary.error,
      state.pnlCurve.error,
      state.tradePnlCurve.error,
      state.tradeOutcomes.error,
      state.recentTrades.error,
    ],
  )

  return {
    ...state,
    selectedAccount,
    emptyStates,
    aggregatedErrors,
    selectAccount,
    setDateRange,
    setTimezone,
    applyCustomDateRange,
    refreshAll,
  }
}
