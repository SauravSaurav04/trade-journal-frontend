import { useSyncExternalStore } from 'react'
import { authSession } from '../services/authSession.ts'
import type { AuthState } from '../types/auth.ts'

/**
 * Subscribes a React component to the in-memory authentication session state.
 * Rehydrated automatically on application startup via POST /api/v1/auth/refresh
 * when a valid HttpOnly refresh cookie exists.
 */
export function useAuthSession(): AuthState {
  return useSyncExternalStore(authSession.subscribe, authSession.getState)
}
