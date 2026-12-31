import type { AuthRoute, AuthState } from '../types/auth.ts'

export const ROUTE_PATHS: Record<AuthRoute, string> = {
  landing: '/',
  login: '/login',
  signup: '/signup',
  dashboard: '/dashboard',
  trades: '/trades',
}

export type ProtectedRouteView = 'render' | 'loading' | 'redirect-landing'

export function isProtectedRoute(route: AuthRoute): boolean {
  return route === 'dashboard' || route === 'trades'
}

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim()
  if (!trimmed) {
    return '/'
  }
  return trimmed.replace(/\/+$/, '') || '/'
}

export function resolveRoute(pathname: string): AuthRoute {
  const normalized = normalizePathname(pathname)
  if (normalized === ROUTE_PATHS.login) {
    return 'login'
  }
  if (normalized === ROUTE_PATHS.signup) {
    return 'signup'
  }
  if (normalized === ROUTE_PATHS.dashboard) {
    return 'dashboard'
  }
  if (normalized === ROUTE_PATHS.trades) {
    return 'trades'
  }
  return 'landing'
}

/**
 * Determines what the router should render for the current route given
 * the in-memory authentication/session restoration state.
 *
 * - Public routes ('landing', 'login', 'signup') always render directly.
 * - Protected routes ('/dashboard', '/trades') wait in 'loading' while session
 *   restoration is in progress so neither the landing page nor protected content flashes.
 * - Authenticated users can render protected routes.
 * - Unauthenticated or failed restoration silently redirects to '/'.
 */
export function resolveProtectedRouteView(
  route: AuthRoute,
  authState: Pick<AuthState, 'status' | 'isInitialized' | 'isAuthenticated'>,
): ProtectedRouteView {
  if (!isProtectedRoute(route)) {
    return 'render'
  }

  if (
    !authState.isInitialized ||
    authState.status === 'idle' ||
    authState.status === 'initializing'
  ) {
    return 'loading'
  }

  if (authState.isAuthenticated && authState.status === 'authenticated') {
    return 'render'
  }

  return 'redirect-landing'
}
