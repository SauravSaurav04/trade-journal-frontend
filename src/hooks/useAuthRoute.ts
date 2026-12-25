import { useCallback, useEffect, useState } from 'react'
import type { AuthRoute } from '../types/auth.ts'

const ROUTE_PATHS: Record<AuthRoute, string> = {
  landing: '/',
  login: '/login',
  signup: '/signup',
}

function resolveRoute(pathname: string): AuthRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (normalized === '/login') {
    return 'login'
  }
  if (normalized === '/signup') {
    return 'signup'
  }
  return 'landing'
}

/**
 * Lightweight History API router for the existing SPA setup (no extra dependency).
 * Supports direct URL entry, browser refresh, push navigation, and back/forward buttons.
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
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'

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
  const closeAuth = useCallback(() => navigate('landing'), [navigate])

  return {
    route,
    navigate,
    openLogin,
    openSignup,
    closeAuth,
  }
}
