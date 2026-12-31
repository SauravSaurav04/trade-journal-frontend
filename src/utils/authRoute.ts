import type { AuthRoute, AuthState } from '../types/auth.ts'

export const ROUTE_PATHS: Record<Exclude<AuthRoute, 'trade-details' | 'trade-edit'>, string> = {
  landing: '/',
  login: '/login',
  signup: '/signup',
  dashboard: '/dashboard',
  trades: '/trades',
}

export interface RouteMatch {
  route: AuthRoute
  tradeId: string | null
}

export type ProtectedRouteView = 'render' | 'loading' | 'redirect-landing'

export function isProtectedRoute(route: AuthRoute): boolean {
  return (
    route === 'dashboard' ||
    route === 'trades' ||
    route === 'trade-details' ||
    route === 'trade-edit'
  )
}

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim()
  if (!trimmed) {
    return '/'
  }
  return trimmed.replace(/\/+$/, '') || '/'
}

export function buildTradeDetailsPath(tradeId: string): string {
  return `/trades/${encodeURIComponent(tradeId.trim())}`
}

export function buildEditTradePath(tradeId: string): string {
  return `/trades/${encodeURIComponent(tradeId.trim())}/edit`
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function resolveRouteMatch(pathname: string): RouteMatch {
  const normalized = normalizePathname(pathname)
  if (normalized === ROUTE_PATHS.login) {
    return { route: 'login', tradeId: null }
  }
  if (normalized === ROUTE_PATHS.signup) {
    return { route: 'signup', tradeId: null }
  }
  if (normalized === ROUTE_PATHS.dashboard) {
    return { route: 'dashboard', tradeId: null }
  }
  if (normalized === ROUTE_PATHS.trades) {
    return { route: 'trades', tradeId: null }
  }
  if (normalized.startsWith('/trades/')) {
    const rest = normalized.slice('/trades/'.length)
    const parts = rest.split('/')
    if (parts.length === 2 && parts[0] && parts[1] === 'edit') {
      return { route: 'trade-edit', tradeId: decodeSegment(parts[0]) }
    }
    if (parts.length === 1 && parts[0]) {
      return { route: 'trade-details', tradeId: decodeSegment(parts[0]) }
    }
  }
  return { route: 'landing', tradeId: null }
}

export function resolveRoute(pathname: string): AuthRoute {
  return resolveRouteMatch(pathname).route
}

/**
 * Determines what the router should render for the current route given
 * the in-memory authentication/session restoration state.
 *
 * - Public routes ('landing', 'login', 'signup') always render directly.
 * - Protected routes ('/dashboard', '/trades', '/trades/:tradeId', '/trades/:tradeId/edit')
 *   wait in 'loading' while session restoration is in progress so no content flashes.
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
