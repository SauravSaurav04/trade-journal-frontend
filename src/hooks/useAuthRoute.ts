import { useCallback, useEffect, useState } from 'react'
import {
  buildEditJournalPath,
  buildEditTradePath,
  buildJournalTradePath,
  buildTradeDetailsPath,
  normalizePathname,
  ROUTE_PATHS,
  resolveRouteMatch,
  type RouteMatch,
  type StaticAuthRoute,
} from '../utils/authRoute.ts'

export type EditTradeNavigationOrigin = 'dashboard' | 'trades' | 'trade-details'

function readEditOriginFromHistory(): EditTradeNavigationOrigin {
  if (typeof window === 'undefined') {
    return 'trade-details'
  }
  const state = window.history.state as { editOrigin?: unknown } | null
  if (
    state &&
    (state.editOrigin === 'dashboard' ||
      state.editOrigin === 'trades' ||
      state.editOrigin === 'trade-details')
  ) {
    return state.editOrigin
  }
  return 'trade-details'
}

/**
 * Lightweight History API router for the existing SPA setup (no extra dependency).
 * Supports direct URL entry, browser refresh, push/replace navigation, dynamic
 * /trades/:tradeId, /trades/:tradeId/edit, /journal/:tradeId, /journal/:tradeId/edit
 * routes, origin tracking for edit navigation, and back/forward buttons.
 */
export function useAuthRoute() {
  const [match, setMatch] = useState<RouteMatch>(() =>
    resolveRouteMatch(window.location.pathname),
  )
  const [editOrigin, setEditOrigin] = useState<EditTradeNavigationOrigin>(() =>
    readEditOriginFromHistory(),
  )

  useEffect(() => {
    const handlePopState = () => {
      setMatch(resolveRouteMatch(window.location.pathname))
      setEditOrigin(readEditOriginFromHistory())
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const commitRoute = useCallback(
    (
      targetPath: string,
      nextMatch: RouteMatch,
      historyState: Record<string, string>,
      options?: { replace?: boolean },
    ) => {
      const currentPath = normalizePathname(window.location.pathname)

      if (currentPath !== targetPath) {
        if (options?.replace) {
          window.history.replaceState(historyState, '', targetPath)
        } else {
          window.history.pushState(historyState, '', targetPath)
        }
      }

      setMatch(nextMatch)
    },
    [],
  )

  const navigate = useCallback(
    (nextRoute: StaticAuthRoute, options?: { replace?: boolean }) => {
      commitRoute(
        ROUTE_PATHS[nextRoute],
        { route: nextRoute, tradeId: null },
        { authRoute: nextRoute },
        options,
      )
    },
    [commitRoute],
  )

  const navigateToTradeDetails = useCallback(
    (tradeId: string, options?: { replace?: boolean }) => {
      commitRoute(
        buildTradeDetailsPath(tradeId),
        { route: 'trade-details', tradeId },
        { authRoute: 'trade-details', tradeId },
        options,
      )
    },
    [commitRoute],
  )

  const navigateToEditTrade = useCallback(
    (
      tradeId: string,
      options?: { replace?: boolean; origin?: EditTradeNavigationOrigin },
    ) => {
      const origin: EditTradeNavigationOrigin = options?.origin ?? 'trade-details'
      setEditOrigin(origin)
      commitRoute(
        buildEditTradePath(tradeId),
        { route: 'trade-edit', tradeId },
        { authRoute: 'trade-edit', tradeId, editOrigin: origin },
        options,
      )
    },
    [commitRoute],
  )

  const navigateToJournalTrade = useCallback(
    (tradeId: string, options?: { replace?: boolean }) => {
      commitRoute(
        buildJournalTradePath(tradeId),
        { route: 'journal-trade', tradeId },
        { authRoute: 'journal-trade', tradeId },
        options,
      )
    },
    [commitRoute],
  )

  const navigateToEditJournal = useCallback(
    (tradeId: string, options?: { replace?: boolean }) => {
      commitRoute(
        buildEditJournalPath(tradeId),
        { route: 'journal-edit', tradeId },
        { authRoute: 'journal-edit', tradeId },
        options,
      )
    },
    [commitRoute],
  )

  const openLogin = useCallback(() => navigate('login'), [navigate])
  const openSignup = useCallback(() => navigate('signup'), [navigate])
  const openDashboard = useCallback(() => navigate('dashboard'), [navigate])
  const openTrades = useCallback(() => navigate('trades'), [navigate])
  const openAddTrade = useCallback(() => navigate('add-trade'), [navigate])
  const openJournal = useCallback(() => navigate('journal'), [navigate])
  const closeAuth = useCallback(() => navigate('landing'), [navigate])

  return {
    route: match.route,
    tradeId: match.tradeId,
    editOrigin,
    navigate,
    navigateToTradeDetails,
    navigateToEditTrade,
    navigateToJournalTrade,
    navigateToEditJournal,
    openLogin,
    openSignup,
    openDashboard,
    openTrades,
    openAddTrade,
    openJournal,
    closeAuth,
  }
}
