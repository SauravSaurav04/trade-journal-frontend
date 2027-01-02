import type { AuthRoute, AuthState } from '../types/auth.ts'

export type StaticAuthRoute = Exclude<
  AuthRoute,
  'trade-details' | 'trade-edit' | 'journal-trade' | 'journal-edit'
>

export const TRADE_ID_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const ROUTE_PATHS: Record<StaticAuthRoute, string> = {
  landing: '/',
  login: '/login',
  signup: '/signup',
  dashboard: '/dashboard',
  trades: '/trades',
  'add-trade': '/add-trade',
  journal: '/journal',
}

export interface RouteMatch {
  route: AuthRoute
  tradeId: string | null
}

export type ProtectedRouteView = 'render' | 'loading' | 'redirect-landing'

export function isValidTradeId(tradeId: string | null | undefined): boolean {
  if (typeof tradeId !== 'string') {
    return false
  }
  return TRADE_ID_UUID_PATTERN.test(tradeId.trim())
}

export function isProtectedRoute(route: AuthRoute): boolean {
  return (
    route === 'dashboard' ||
    route === 'trades' ||
    route === 'add-trade' ||
    route === 'trade-details' ||
    route === 'trade-edit' ||
    route === 'journal' ||
    route === 'journal-trade' ||
    route === 'journal-edit'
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

export function buildJournalTradePath(tradeId: string): string {
  return `/journal/${encodeURIComponent(tradeId.trim())}`
}

export function buildEditJournalPath(tradeId: string): string {
  return `/journal/${encodeURIComponent(tradeId.trim())}/edit`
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
  if (normalized === ROUTE_PATHS['add-trade']) {
    return { route: 'add-trade', tradeId: null }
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
  if (normalized === ROUTE_PATHS.journal) {
    return { route: 'journal', tradeId: null }
  }
  if (normalized.startsWith('/journal/')) {
    const rest = normalized.slice('/journal/'.length)
    const parts = rest.split('/')
    if (parts.length === 2 && parts[0] && parts[1] === 'edit') {
      return { route: 'journal-edit', tradeId: decodeSegment(parts[0]) }
    }
    if (parts.length === 1 && parts[0]) {
      return { route: 'journal-trade', tradeId: decodeSegment(parts[0]) }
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
 * - Protected routes ('/dashboard', '/trades', '/trades/:tradeId', '/trades/:tradeId/edit',
 *   '/journal', '/journal/:tradeId', '/journal/:tradeId/edit') wait in 'loading' while session
 *   restoration is in progress so no content flashes.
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
