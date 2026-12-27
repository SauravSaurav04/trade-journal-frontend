import type { AuthResponse, AuthState } from '../types/auth.ts'

const INITIAL_STATE: AuthState = {
  status: 'idle',
  isInitialized: false,
  isAuthenticated: false,
  accessToken: null,
  tokenType: null,
  expiresIn: null,
  user: null,
  restorationError: null,
}

const UNAUTHENTICATED_STATE: AuthState = {
  status: 'unauthenticated',
  isInitialized: true,
  isAuthenticated: false,
  accessToken: null,
  tokenType: null,
  expiresIn: null,
  user: null,
  restorationError: null,
}

let currentState: AuthState = INITIAL_STATE
let sessionRevision = 0
const listeners = new Set<() => void>()

function notifyListeners(): void {
  for (const listener of listeners) {
    listener()
  }
}

/**
 * In-memory authentication session store.
 *
 * Security and lifecycle notes:
 * - Access tokens are held exclusively in JavaScript memory (never in
 *   localStorage, sessionStorage, or readable cookies).
 * - Refresh tokens are managed solely by the browser via HttpOnly cookies.
 * - On application startup, session restoration calls POST /api/v1/auth/refresh
 *   to rehydrate this in-memory session when a valid refresh cookie exists.
 */
export const authSession = {
  getState(): AuthState {
    return currentState
  },

  getRevision(): number {
    return sessionRevision
  },

  getAccessToken(): string | null {
    return currentState.accessToken
  },

  getAuthorizationHeader(): string | null {
    if (!currentState.accessToken || !currentState.tokenType) {
      return null
    }
    return `${currentState.tokenType} ${currentState.accessToken}`
  },

  markInitializing(): void {
    if (currentState.status === 'initializing') {
      return
    }
    currentState = {
      ...currentState,
      status: 'initializing',
      isInitialized: false,
      restorationError: null,
    }
    notifyListeners()
  },

  setSession(response: AuthResponse): void {
    sessionRevision += 1
    currentState = {
      status: 'authenticated',
      isInitialized: true,
      isAuthenticated: true,
      accessToken: response.accessToken,
      tokenType: response.tokenType,
      expiresIn: response.expiresIn,
      user: response.user,
      restorationError: null,
    }
    notifyListeners()
  },

  clearSession(): void {
    sessionRevision += 1
    currentState = UNAUTHENTICATED_STATE
    notifyListeners()
  },

  setRestorationError(message: string): void {
    sessionRevision += 1
    currentState = {
      status: 'error',
      isInitialized: true,
      isAuthenticated: false,
      accessToken: null,
      tokenType: null,
      expiresIn: null,
      user: null,
      restorationError: message,
    }
    notifyListeners()
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
