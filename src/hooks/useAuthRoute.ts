import { useCallback, useEffect, useState } from 'react'
import type { AuthRoute } from '../types/auth.ts'
import {
  buildEditTradePath,
  buildTradeDetailsPath,
  normalizePathname,
  ROUTE_PATHS,
  resolveRouteMatch,
  type RouteMatch,
} from '../utils/authRoute.ts'

/**
 * Lightweight History API router for the existing SPA setup (no extra dependency).
 * Supports direct URL entry, browser refresh, push/replace navigation, dynamic
 * /trades/:tradeId and /trades/:tradeId/edit routes, and back/forward buttons.
 */
export function useAuthRoute() {
  const [match, setMatch] = useState<RouteMatch>(() =>
    resolveRouteMatch(window.location.pathname),
  )

  useEffect(() => {
    const handlePopState = () => {
      setMatch(resolveRouteMatch(window.location.pathname))
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const navigate = useCallback(
    (
      nextRoute: Exclude<AuthRoute, 'trade-details' | 'trade-edit'>,
      options?: { replace?: boolean },
    ) => {
      const targetPath = ROUTE_PATHS[nextRoute]
      const currentPath = normalizePathname(window.location.pathname)

      if (currentPath !== targetPath) {
        if (options?.replace) {
          window.history.replaceState({ authRoute: nextRoute }, '', targetPath)
        } else {
          window.history.pushState({ authRoute: nextRoute }, '', targetPath)
        }
      }

      setMatch({ route: nextRoute, tradeId: null })
    },
    [],
  )

  const navigateToTradeDetails = useCallback(
    (tradeId: string, options?: { replace?: boolean }) => {
      const targetPath = buildTradeDetailsPath(tradeId)
      const currentPath = normalizePathname(window.location.pathname)

      if (currentPath !== targetPath) {
        if (options?.replace) {
          window.history.replaceState({ authRoute: 'trade-details', tradeId }, '', targetPath)
        } else {
          window.history.pushState({ authRoute: 'trade-details', tradeId }, '', targetPath)
        }
      }

      setMatch({ route: 'trade-details', tradeId })
    },
    [],
  )

  const navigateToEditTrade = useCallback(
    (tradeId: string, options?: { replace?: boolean }) => {
      const targetPath = buildEditTradePath(tradeId)
      const currentPath = normalizePathname(window.location.pathname)

      if (currentPath !== targetPath) {
        if (options?.replace) {
          window.history.replaceState({ authRoute: 'trade-edit', tradeId }, '', targetPath)
        } else {
          window.history.pushState({ authRoute: 'trade-edit', tradeId }, '', targetPath)
        }
      }

      setMatch({ route: 'trade-edit', tradeId })
    },
    [],
  )

  const openLogin = useCallback(() => navigate('login'), [navigate])
  const openSignup = useCallback(() => navigate('signup'), [navigate])
  const openDashboard = useCallback(() => navigate('dashboard'), [navigate])
  const openTrades = useCallback(() => navigate('trades'), [navigate])
  const closeAuth = useCallback(() => navigate('landing'), [navigate])

  return {
    route: match.route,
    tradeId: match.tradeId,
    navigate,
    navigateToTradeDetails,
    navigateToEditTrade,
    openLogin,
    openSignup,
    openDashboard,
    openTrades,
    closeAuth,
  }
}
