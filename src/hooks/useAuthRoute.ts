import { useCallback, useEffect, useState } from 'react'
import type { AuthRoute } from '../types/auth.ts'
import { normalizePathname, ROUTE_PATHS, resolveRoute } from '../utils/authRoute.ts'

/**
 * Lightweight History API router for the existing SPA setup (no extra dependency).
 * Supports direct URL entry, browser refresh, push/replace navigation, and back/forward buttons.
 */
export function useAuthRoute() {
  const [route, setRoute] = useState<AuthRoute>(() => resolveRoute(window.location.pathname))

  useEffect(() => {
    const handlePopState = () => {
      setRoute(resolveRoute(window.location.pathname))
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const navigate = useCallback((nextRoute: AuthRoute, options?: { replace?: boolean }) => {
    const targetPath = ROUTE_PATHS[nextRoute]
    const currentPath = normalizePathname(window.location.pathname)

    if (currentPath !== targetPath) {
      if (options?.replace) {
        window.history.replaceState({ authRoute: nextRoute }, '', targetPath)
      } else {
        window.history.pushState({ authRoute: nextRoute }, '', targetPath)
      }
    }

    setRoute(nextRoute)
  }, [])

  const openLogin = useCallback(() => navigate('login'), [navigate])
  const openSignup = useCallback(() => navigate('signup'), [navigate])
  const openDashboard = useCallback(() => navigate('dashboard'), [navigate])
  const openTrades = useCallback(() => navigate('trades'), [navigate])
  const closeAuth = useCallback(() => navigate('landing'), [navigate])

  return {
    route,
    navigate,
    openLogin,
    openSignup,
    openDashboard,
    openTrades,
    closeAuth,
  }
}
