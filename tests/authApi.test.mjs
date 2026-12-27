import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalEnv = process.env.VITE_API_BASE_URL

function restoreEnvironment() {
  globalThis.fetch = originalFetch
  if (originalEnv === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = originalEnv
  }
}

async function loadAuthModules(baseUrl) {
  if (baseUrl === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = baseUrl
  }

  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const authApi = await server.ssrLoadModule('/src/services/authApi.ts')
    const authService = await server.ssrLoadModule('/src/services/authService.ts')
    const authSession = await server.ssrLoadModule('/src/services/authSession.ts')
    return {
      authApi,
      authService: authService.authService,
      authSession: authSession.authSession,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

function createJsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  })
}

const VALID_PAYLOAD = {
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  password: 'SecurePassword123!',
  acceptedTerms: true,
}

const CREATED_USER = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  role: 'USER',
}

describe('signupRequest and authService.signup', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('returns NOT_CONFIGURED when VITE_API_BASE_URL is missing', async () => {
    const { authApi, close } = await loadAuthModules(undefined)
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
      assert.equal(authApi.isAuthApiConfigured(), false)
    } finally {
      await close()
    }
  })

  it('returns NOT_CONFIGURED when VITE_API_BASE_URL is invalid', async () => {
    const { authApi, close } = await loadAuthModules('not-a-valid-url')
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
      assert.match(result.message ?? '', /invalid/i)
    } finally {
      await close()
    }
  })

  it('posts JSON payload with credentials include and handles HTTP 201', async () => {
    let capturedUrl
    let capturedInit
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedInit = init
      return createJsonResponse(201, CREATED_USER)
    }

    const { authService, close } = await loadAuthModules('http://localhost:8080/')
    try {
      const result = await authService.signup({
        ...VALID_PAYLOAD,
        firstName: '  John  ',
        lastName: '  Doe ',
        email: '  john@example.com ',
        password: ' SecurePassword123! ',
      })

      assert.equal(capturedUrl, 'http://localhost:8080/api/v1/auth/register')
      assert.equal(capturedInit.method, 'POST')
      assert.equal(capturedInit.credentials, 'include')
      assert.equal(capturedInit.headers['Content-Type'], 'application/json')
      assert.deepEqual(JSON.parse(capturedInit.body), {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        password: ' SecurePassword123! ',
        acceptedTerms: true,
      })

      assert.equal(result.ok, true)
      assert.deepEqual(result.data, CREATED_USER)
      assert.ok(result.message)
    } finally {
      await close()
    }
  })

  it('handles HTTP 201 with unexpected response body safely', async () => {
    globalThis.fetch = async () => createJsonResponse(201, { ok: true })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
    } finally {
      await close()
    }
  })

  it('maps HTTP 400 ApiError validation errors to signup field errors', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(400, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed.',
        path: '/api/v1/auth/register',
        fieldErrors: [
          { field: 'email', message: 'Please enter a valid email address.' },
          { field: 'password', message: 'Password is too weak.' },
          { field: 'unknownField', message: 'Should be ignored.' },
        ],
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'VALIDATION_ERROR')
      assert.equal(result.message, 'Validation failed.')
      assert.deepEqual(result.fieldErrors, {
        email: 'Please enter a valid email address.',
        password: 'Password is too weak.',
      })
    } finally {
      await close()
    }
  })

  it('handles HTTP 409 conflict when email is already registered', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(409, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 409,
        error: 'Conflict',
        message: 'An account with this email already exists.',
        path: '/api/v1/auth/register',
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'CONFLICT')
      assert.equal(result.message, 'An account with this email already exists.')
    } finally {
      await close()
    }
  })

  it('hides internal details on HTTP 500 responses', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(500, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 500,
        error: 'Internal Server Error',
        message: 'java.lang.NullPointerException: secret stack trace\n\tat com.selfedge.AuthService',
        path: '/api/v1/auth/register',
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
      assert.doesNotMatch(result.message ?? '', /NullPointerException|selfedge|stack/i)
    } finally {
      await close()
    }
  })

  it('handles network failures gracefully', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch')
    }

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.signupRequest(VALID_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NETWORK_ERROR')
      assert.match(result.message ?? '', /unable to reach the server/i)
    } finally {
      await close()
    }
  })
})

const VALID_LOGIN_PAYLOAD = {
  email: 'john@example.com',
  password: 'SecurePassword123!',
  rememberMe: true,
}

const LOGIN_AUTH_RESPONSE = {
  accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.signature',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: CREATED_USER,
}

async function loadAuthSessionModule() {
  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const module = await server.ssrLoadModule('/src/services/authSession.ts')
    return {
      authSession: module.authSession,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

describe('loginRequest and authService.login', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('returns NOT_CONFIGURED when VITE_API_BASE_URL is missing', async () => {
    const { authApi, close } = await loadAuthModules(undefined)
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
    } finally {
      await close()
    }
  })

  it('returns NOT_CONFIGURED when VITE_API_BASE_URL is invalid', async () => {
    const { authApi, close } = await loadAuthModules('ftp://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
      assert.match(result.message ?? '', /invalid/i)
    } finally {
      await close()
    }
  })

  it('posts JSON payload with credentials include and parses HTTP 200 AuthResponse', async () => {
    let capturedUrl
    let capturedInit
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedInit = init
      return createJsonResponse(200, LOGIN_AUTH_RESPONSE)
    }

    const { authService, close } = await loadAuthModules('http://localhost:8080/')
    try {
      const result = await authService.login({
        email: '  john@example.com  ',
        password: ' SecurePassword123! ',
        rememberMe: true,
      })

      assert.equal(capturedUrl, 'http://localhost:8080/api/v1/auth/login')
      assert.equal(capturedInit.method, 'POST')
      assert.equal(capturedInit.credentials, 'include')
      assert.equal(capturedInit.headers['Content-Type'], 'application/json')
      assert.deepEqual(JSON.parse(capturedInit.body), {
        email: 'john@example.com',
        password: ' SecurePassword123! ',
        rememberMe: true,
      })

      assert.equal(result.ok, true)
      assert.deepEqual(result.data, LOGIN_AUTH_RESPONSE)
      assert.ok(result.message)
    } finally {
      await close()
    }
  })

  it('rejects malformed HTTP 200 AuthResponse payloads', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(200, {
        accessToken: '',
        tokenType: 'Bearer',
        expiresIn: 0,
        user: CREATED_USER,
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
    } finally {
      await close()
    }
  })

  it('maps HTTP 400 validation errors to login field errors', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(400, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed.',
        path: '/api/v1/auth/login',
        fieldErrors: [
          { field: 'email', message: 'Please enter a valid email address.' },
          { field: 'password', message: 'Password is required.' },
          { field: 'unknownField', message: 'Ignored.' },
        ],
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'VALIDATION_ERROR')
      assert.equal(result.message, 'Validation failed.')
      assert.deepEqual(result.fieldErrors, {
        email: 'Please enter a valid email address.',
        password: 'Password is required.',
      })
    } finally {
      await close()
    }
  })

  it('handles HTTP 401 invalid credentials', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(401, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid email or password.',
        path: '/api/v1/auth/login',
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'UNAUTHORIZED')
      assert.equal(result.message, 'Invalid email or password.')
    } finally {
      await close()
    }
  })

  it('handles HTTP 429 rate limiting with Retry-After header', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(
        429,
        {
          timestamp: '2026-12-27T00:00:00Z',
          status: 429,
          error: 'Too Many Requests',
          message: 'Too many login attempts. Please try again later.',
          path: '/api/v1/auth/login',
        },
        { 'Retry-After': '45' },
      )

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'RATE_LIMITED')
      assert.equal(result.message, 'Too many login attempts. Please try again in 45 seconds.')
    } finally {
      await close()
    }
  })

  it('hides internal details on HTTP 500 login responses', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(500, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 500,
        error: 'Internal Server Error',
        message: 'org.springframework.jdbc.BadSqlGrammarException: secret query',
        path: '/api/v1/auth/login',
      })

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
      assert.doesNotMatch(result.message ?? '', /BadSqlGrammar|springframework|secret/i)
    } finally {
      await close()
    }
  })

  it('handles network failures gracefully during login', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch')
    }

    const { authApi, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authApi.loginRequest(VALID_LOGIN_PAYLOAD)
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NETWORK_ERROR')
      assert.match(result.message ?? '', /unable to reach the server/i)
    } finally {
      await close()
    }
  })
})

describe('authSession in-memory store', () => {
  it('stores access token strictly in memory and notifies subscribers', async () => {
    const { authSession, close } = await loadAuthSessionModule()
    let notifications = 0
    const unsubscribe = authSession.subscribe(() => {
      notifications += 1
    })

    const originalLocalStorage = globalThis.localStorage
    const originalSessionStorage = globalThis.sessionStorage
    let webStorageTouched = false
    const guardStorage = new Proxy(
      {},
      {
        get() {
          webStorageTouched = true
          throw new Error('Web storage must not be accessed')
        },
      },
    )
    Object.defineProperty(globalThis, 'localStorage', {
      value: guardStorage,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: guardStorage,
      configurable: true,
    })

    try {
      assert.equal(authSession.getState().isAuthenticated, false)
      assert.equal(authSession.getAccessToken(), null)
      assert.equal(authSession.getAuthorizationHeader(), null)

      authSession.setSession(LOGIN_AUTH_RESPONSE)

      assert.equal(notifications, 1)
      assert.equal(authSession.getState().isAuthenticated, true)
      assert.equal(authSession.getAccessToken(), LOGIN_AUTH_RESPONSE.accessToken)
      assert.equal(
        authSession.getAuthorizationHeader(),
        `Bearer ${LOGIN_AUTH_RESPONSE.accessToken}`,
      )
      assert.deepEqual(authSession.getState().user, CREATED_USER)
      assert.equal(webStorageTouched, false)

      authSession.clearSession()

      assert.equal(notifications, 2)
      assert.equal(authSession.getState().isAuthenticated, false)
      assert.equal(authSession.getAccessToken(), null)
      assert.equal(authSession.getAuthorizationHeader(), null)
      assert.equal(webStorageTouched, false)
    } finally {
      unsubscribe()
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        configurable: true,
      })
      Object.defineProperty(globalThis, 'sessionStorage', {
        value: originalSessionStorage,
        configurable: true,
      })
      await close()
    }
  })
})

describe('refreshRequest and session restoration', () => {
  afterEach(() => {
    restoreEnvironment()
  })

  it('restores session on HTTP 200 without request body and keeps token in memory', async () => {
    let capturedUrl
    let capturedInit
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url)
      capturedInit = init
      return createJsonResponse(200, LOGIN_AUTH_RESPONSE)
    }

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080/')
    try {
      assert.equal(authSession.getState().status, 'idle')
      assert.equal(authSession.getState().isInitialized, false)
      assert.equal(authSession.getState().isAuthenticated, false)

      const result = await authService.restoreSession()

      assert.equal(capturedUrl, 'http://localhost:8080/api/v1/auth/refresh')
      assert.equal(capturedInit.method, 'POST')
      assert.equal(capturedInit.credentials, 'include')
      assert.equal(capturedInit.body, undefined)

      assert.equal(result.ok, true)
      assert.deepEqual(result.data, LOGIN_AUTH_RESPONSE)

      const state = authSession.getState()
      assert.equal(state.status, 'authenticated')
      assert.equal(state.isInitialized, true)
      assert.equal(state.isAuthenticated, true)
      assert.equal(state.accessToken, LOGIN_AUTH_RESPONSE.accessToken)
      assert.equal(state.tokenType, 'Bearer')
      assert.equal(state.expiresIn, 900)
      assert.deepEqual(state.user, CREATED_USER)
      assert.equal(state.restorationError, null)
    } finally {
      await close()
    }
  })

  it('handles HTTP 401 silently for first-time visitors', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(401, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid or expired refresh token.',
        path: '/api/v1/auth/refresh',
      })

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authService.restoreSession()

      assert.equal(result.ok, false)
      assert.equal(result.code, 'UNAUTHORIZED')

      const state = authSession.getState()
      assert.equal(state.status, 'unauthenticated')
      assert.equal(state.isInitialized, true)
      assert.equal(state.isAuthenticated, false)
      assert.equal(state.accessToken, null)
      assert.equal(state.user, null)
      assert.equal(state.restorationError, null)
    } finally {
      await close()
    }
  })

  it('clears existing in-memory session on HTTP 401 expired or revoked token', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(401, {
        message: 'Invalid or expired refresh token.',
      })

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      authSession.setSession(LOGIN_AUTH_RESPONSE)
      assert.equal(authSession.getState().isAuthenticated, true)

      const result = await authService.restoreSession()

      assert.equal(result.ok, false)
      assert.equal(result.code, 'UNAUTHORIZED')

      const state = authSession.getState()
      assert.equal(state.status, 'unauthenticated')
      assert.equal(state.isInitialized, true)
      assert.equal(state.isAuthenticated, false)
      assert.equal(state.accessToken, null)
      assert.equal(state.user, null)
      assert.equal(state.restorationError, null)
    } finally {
      await close()
    }
  })

  it('finishes initialization safely without authenticating on HTTP 500', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(500, {
        timestamp: '2026-12-27T00:00:00Z',
        status: 500,
        error: 'Internal Server Error',
        message: 'java.lang.RuntimeException: internal details',
        path: '/api/v1/auth/refresh',
      })

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authService.restoreSession()

      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
      assert.doesNotMatch(result.message ?? '', /RuntimeException|internal details/i)

      const state = authSession.getState()
      assert.equal(state.status, 'error')
      assert.equal(state.isInitialized, true)
      assert.equal(state.isAuthenticated, false)
      assert.equal(state.accessToken, null)
      assert.ok(state.restorationError)
    } finally {
      await close()
    }
  })

  it('handles network failures gracefully without crashing or staying stuck initializing', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch')
    }

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authService.restoreSession()

      assert.equal(result.ok, false)
      assert.equal(result.code, 'NETWORK_ERROR')

      const state = authSession.getState()
      assert.equal(state.status, 'error')
      assert.equal(state.isInitialized, true)
      assert.equal(state.isAuthenticated, false)
      assert.equal(state.accessToken, null)
      assert.match(state.restorationError ?? '', /unable to reach the server/i)
    } finally {
      await close()
    }
  })

  it('handles missing or invalid API base URL safely during restoration', async () => {
    const missingEnv = await loadAuthModules(undefined)
    try {
      const result = await missingEnv.authService.restoreSession()
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
      assert.equal(missingEnv.authSession.getState().isInitialized, true)
      assert.equal(missingEnv.authSession.getState().isAuthenticated, false)
      assert.equal(missingEnv.authSession.getState().status, 'error')
    } finally {
      await missingEnv.close()
    }

    const invalidEnv = await loadAuthModules('not-a-url')
    try {
      const result = await invalidEnv.authService.restoreSession()
      assert.equal(result.ok, false)
      assert.equal(result.code, 'NOT_CONFIGURED')
      assert.equal(invalidEnv.authSession.getState().isInitialized, true)
      assert.equal(invalidEnv.authSession.getState().isAuthenticated, false)
      assert.equal(invalidEnv.authSession.getState().status, 'error')
    } finally {
      await invalidEnv.close()
    }
  })

  it('rejects malformed HTTP 200 AuthResponse payloads on refresh', async () => {
    globalThis.fetch = async () =>
      createJsonResponse(200, {
        accessToken: 'only-token',
      })

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const result = await authService.restoreSession()
      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
      assert.equal(authSession.getState().isInitialized, true)
      assert.equal(authSession.getState().isAuthenticated, false)
      assert.equal(authSession.getState().status, 'error')
    } finally {
      await close()
    }
  })

  it('deduplicates concurrent restoreSession calls with single-flight promise', async () => {
    let callCount = 0
    let resolveFetch
    globalThis.fetch = async () => {
      callCount += 1
      return new Promise((resolve) => {
        resolveFetch = () => resolve(createJsonResponse(200, LOGIN_AUTH_RESPONSE))
      })
    }

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const p1 = authService.restoreSession()
      const p2 = authService.restoreSession()
      const p3 = authService.restoreSession()

      assert.equal(callCount, 1)
      assert.equal(authSession.getState().status, 'initializing')

      resolveFetch()
      const [r1, r2, r3] = await Promise.all([p1, p2, p3])

      assert.equal(callCount, 1)
      assert.deepEqual(r1, r2)
      assert.deepEqual(r2, r3)
      assert.equal(r1.ok, true)
      assert.equal(authSession.getState().isAuthenticated, true)

      // A future intentional restoreSession() call after completion is still allowed
      globalThis.fetch = async () => {
        callCount += 1
        return createJsonResponse(200, LOGIN_AUTH_RESPONSE)
      }
      const r4 = await authService.restoreSession()
      assert.equal(callCount, 2)
      assert.equal(r4.ok, true)
    } finally {
      await close()
    }
  })

  it('makes initializeSession idempotent across concurrent and post-completion calls', async () => {
    let callCount = 0
    globalThis.fetch = async () => {
      callCount += 1
      return createJsonResponse(401, {
        message: 'Invalid or expired refresh token.',
      })
    }

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const [first, second] = await Promise.all([
        authService.initializeSession(),
        authService.initializeSession(),
      ])
      const third = await authService.initializeSession()

      assert.equal(callCount, 1)
      assert.deepEqual(first, second)
      assert.deepEqual(second, third)
      assert.equal(first.ok, false)
      assert.equal(first.code, 'UNAUTHORIZED')
      assert.equal(authSession.getState().status, 'unauthenticated')
      assert.equal(authSession.getState().isInitialized, true)
    } finally {
      await close()
    }
  })

  it('does not overwrite a newer manual login session when startup refresh resolves late', async () => {
    let resolveFetch
    globalThis.fetch = async () =>
      new Promise((resolve) => {
        resolveFetch = () => resolve(createJsonResponse(401, { message: 'No cookie.' }))
      })

    const { authService, authSession, close } = await loadAuthModules('http://localhost:8080')
    try {
      const initPromise = authService.initializeSession()
      assert.equal(authSession.getState().status, 'initializing')

      // Simulate manual login completing before startup /refresh responds
      authSession.setSession(LOGIN_AUTH_RESPONSE)

      resolveFetch()
      await initPromise

      assert.equal(authSession.getState().isAuthenticated, true)
      assert.equal(authSession.getState().status, 'authenticated')
      assert.equal(authSession.getAccessToken(), LOGIN_AUTH_RESPONSE.accessToken)
    } finally {
      await close()
    }
  })
})
