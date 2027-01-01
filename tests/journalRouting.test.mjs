import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const originalWindow = globalThis.window

afterEach(() => {
  if (originalWindow === undefined) {
    delete globalThis.window
  } else {
    globalThis.window = originalWindow
  }
})

async function loadModules() {
  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const authRoute = await server.ssrLoadModule('/src/utils/authRoute.ts')
    const useAuthRouteModule = await server.ssrLoadModule('/src/hooks/useAuthRoute.ts')
    const sidebarModule = await server.ssrLoadModule('/src/components/dashboard/DashboardSidebar.tsx')

    return {
      authRoute,
      useAuthRoute: useAuthRouteModule.useAuthRoute,
      DashboardSidebar: sidebarModule.DashboardSidebar,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const VALID_TRADE_ID = '550e8400-e29b-41d4-a716-446655440000'
const UPPERCASE_TRADE_ID = '550E8400-E29B-41D4-A716-446655440000'
const INVALID_TRADE_ID = 'not-a-valid-uuid'

function installMockWindow(initialPathname) {
  const entries = [{ pathname: initialPathname, state: null }]
  let index = 0
  const listeners = new Map()
  const calls = []

  const mockWindow = {
    location: {
      get pathname() {
        return entries[index].pathname
      },
    },
    history: {
      get state() {
        return entries[index].state
      },
      pushState(state, _title, url) {
        entries.splice(index + 1)
        entries.push({ pathname: String(url), state })
        index = entries.length - 1
        calls.push({ type: 'push', state, url: String(url) })
      },
      replaceState(state, _title, url) {
        entries[index] = { pathname: String(url), state }
        calls.push({ type: 'replace', state, url: String(url) })
      },
      back() {
        if (index > 0) {
          index -= 1
          for (const cb of listeners.get('popstate') ?? []) cb()
        }
      },
      forward() {
        if (index < entries.length - 1) {
          index += 1
          for (const cb of listeners.get('popstate') ?? []) cb()
        }
      },
    },
    addEventListener(type, cb) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(cb)
    },
    removeEventListener(type, cb) {
      listeners.get(type)?.delete(cb)
    },
    _calls: calls,
    _entries: entries,
    _getIndex: () => index,
  }

  globalThis.window = mockWindow
  return mockWindow
}

describe('Phase 2 Journal route resolution & UUID validation', () => {
  it('resolves /journal, /journal/:tradeId, and /journal/:tradeId/edit accurately', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.equal(authRoute.ROUTE_PATHS.journal, '/journal')
      assert.equal(authRoute.resolveRoute('/journal'), 'journal')
      assert.equal(authRoute.resolveRoute('/journal/'), 'journal')
      assert.deepEqual(authRoute.resolveRouteMatch('/journal'), {
        route: 'journal',
        tradeId: null,
      })

      assert.equal(
        authRoute.buildJournalTradePath(`  ${VALID_TRADE_ID}  `),
        `/journal/${VALID_TRADE_ID}`,
      )
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${VALID_TRADE_ID}`), {
        route: 'journal-trade',
        tradeId: VALID_TRADE_ID,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${VALID_TRADE_ID}/`), {
        route: 'journal-trade',
        tradeId: VALID_TRADE_ID,
      })
      assert.equal(authRoute.resolveRoute(`/journal/${VALID_TRADE_ID}`), 'journal-trade')

      assert.equal(
        authRoute.buildEditJournalPath(`  ${VALID_TRADE_ID}  `),
        `/journal/${VALID_TRADE_ID}/edit`,
      )
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${VALID_TRADE_ID}/edit`), {
        route: 'journal-edit',
        tradeId: VALID_TRADE_ID,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${VALID_TRADE_ID}/edit/`), {
        route: 'journal-edit',
        tradeId: VALID_TRADE_ID,
      })
      assert.equal(authRoute.resolveRoute(`/journal/${VALID_TRADE_ID}/edit`), 'journal-edit')

      // Invalid extra sub-paths fall back to landing, matching /trades/* behavior
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${VALID_TRADE_ID}/other`), {
        route: 'landing',
        tradeId: null,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${VALID_TRADE_ID}/edit/extra`), {
        route: 'landing',
        tradeId: null,
      })
    } finally {
      await close()
    }
  })

  it('matches invalid trade IDs at route level and validates UUIDs via isValidTradeId', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.equal(authRoute.isValidTradeId(VALID_TRADE_ID), true)
      assert.equal(authRoute.isValidTradeId(UPPERCASE_TRADE_ID), true)
      assert.equal(authRoute.isValidTradeId(`  ${VALID_TRADE_ID}  `), true)
      assert.equal(authRoute.isValidTradeId(INVALID_TRADE_ID), false)
      assert.equal(authRoute.isValidTradeId(''), false)
      assert.equal(authRoute.isValidTradeId(null), false)
      assert.equal(authRoute.isValidTradeId(undefined), false)

      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${INVALID_TRADE_ID}`), {
        route: 'journal-trade',
        tradeId: INVALID_TRADE_ID,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/journal/${INVALID_TRADE_ID}/edit`), {
        route: 'journal-edit',
        tradeId: INVALID_TRADE_ID,
      })
    } finally {
      await close()
    }
  })

  it('protects all Journal routes identically to Dashboard and Trades routes', async () => {
    const { authRoute, close } = await loadModules()
    try {
      for (const route of ['journal', 'journal-trade', 'journal-edit']) {
        assert.equal(authRoute.isProtectedRoute(route), true)
        assert.equal(
          authRoute.resolveProtectedRouteView(route, {
            status: 'initializing',
            isInitialized: false,
            isAuthenticated: false,
          }),
          'loading',
        )
        assert.equal(
          authRoute.resolveProtectedRouteView(route, {
            status: 'unauthenticated',
            isInitialized: true,
            isAuthenticated: false,
          }),
          'redirect-landing',
        )
        assert.equal(
          authRoute.resolveProtectedRouteView(route, {
            status: 'error',
            isInitialized: true,
            isAuthenticated: false,
          }),
          'redirect-landing',
        )
        assert.equal(
          authRoute.resolveProtectedRouteView(route, {
            status: 'authenticated',
            isInitialized: true,
            isAuthenticated: true,
          }),
          'render',
        )
      }
    } finally {
      await close()
    }
  })

  it('preserves all existing Dashboard, Trades, and Auth routes without collision', async () => {
    const { authRoute, close } = await loadModules()
    try {
      assert.deepEqual(authRoute.resolveRouteMatch('/'), { route: 'landing', tradeId: null })
      assert.deepEqual(authRoute.resolveRouteMatch('/login'), { route: 'login', tradeId: null })
      assert.deepEqual(authRoute.resolveRouteMatch('/signup'), { route: 'signup', tradeId: null })
      assert.deepEqual(authRoute.resolveRouteMatch('/dashboard'), { route: 'dashboard', tradeId: null })
      assert.deepEqual(authRoute.resolveRouteMatch('/trades'), { route: 'trades', tradeId: null })
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${VALID_TRADE_ID}`), {
        route: 'trade-details',
        tradeId: VALID_TRADE_ID,
      })
      assert.deepEqual(authRoute.resolveRouteMatch(`/trades/${VALID_TRADE_ID}/edit`), {
        route: 'trade-edit',
        tradeId: VALID_TRADE_ID,
      })

      assert.equal(authRoute.isProtectedRoute('landing'), false)
      assert.equal(authRoute.isProtectedRoute('login'), false)
      assert.equal(authRoute.isProtectedRoute('signup'), false)
      assert.equal(authRoute.isProtectedRoute('dashboard'), true)
      assert.equal(authRoute.isProtectedRoute('trades'), true)
      assert.equal(authRoute.isProtectedRoute('trade-details'), true)
      assert.equal(authRoute.isProtectedRoute('trade-edit'), true)
    } finally {
      await close()
    }
  })
})

describe('Phase 2 useAuthRoute helpers & history sync', () => {
  it('initializes from direct URL and pushes/replaces Journal routes cleanly', async () => {
    const { useAuthRoute, close } = await loadModules()
    try {
      const mockWindow = installMockWindow(`/journal/${VALID_TRADE_ID}`)
      let api

      function Probe() {
        api = useAuthRoute()
        return null
      }

      renderToStaticMarkup(React.createElement(Probe))
      assert.equal(api.route, 'journal-trade')
      assert.equal(api.tradeId, VALID_TRADE_ID)

      api.openJournal()
      assert.equal(mockWindow.location.pathname, '/journal')
      assert.deepEqual(mockWindow.history.state, { authRoute: 'journal' })

      api.navigateToJournalTrade(VALID_TRADE_ID)
      assert.equal(mockWindow.location.pathname, `/journal/${VALID_TRADE_ID}`)
      assert.deepEqual(mockWindow.history.state, {
        authRoute: 'journal-trade',
        tradeId: VALID_TRADE_ID,
      })

      api.navigateToEditJournal(VALID_TRADE_ID)
      assert.equal(mockWindow.location.pathname, `/journal/${VALID_TRADE_ID}/edit`)
      assert.deepEqual(mockWindow.history.state, {
        authRoute: 'journal-edit',
        tradeId: VALID_TRADE_ID,
      })

      // Replace option replaces the current history entry instead of pushing
      const countBeforeReplace = mockWindow._entries.length
      api.navigateToJournalTrade(UPPERCASE_TRADE_ID, { replace: true })
      assert.equal(mockWindow._entries.length, countBeforeReplace)
      assert.equal(mockWindow.location.pathname, `/journal/${UPPERCASE_TRADE_ID}`)

      // History back/forward reflects pushed Journal entries
      mockWindow.history.back()
      assert.equal(mockWindow.location.pathname, `/journal/${VALID_TRADE_ID}`)
      mockWindow.history.back()
      assert.equal(mockWindow.location.pathname, '/journal')
      mockWindow.history.forward()
      assert.equal(mockWindow.location.pathname, `/journal/${VALID_TRADE_ID}`)
    } finally {
      await close()
    }
  })

  it('supports direct refresh URL on /journal/:tradeId/edit', async () => {
    const { useAuthRoute, close } = await loadModules()
    try {
      installMockWindow(`/journal/${VALID_TRADE_ID}/edit`)
      let api

      function Probe() {
        api = useAuthRoute()
        return null
      }

      renderToStaticMarkup(React.createElement(Probe))
      assert.equal(api.route, 'journal-edit')
      assert.equal(api.tradeId, VALID_TRADE_ID)
    } finally {
      await close()
    }
  })
})

describe('Phase 2 DashboardSidebar Journal integration', () => {
  it('enables exactly one Journal item, activates it on /journal, and preserves Dashboard & Trades', async () => {
    const { DashboardSidebar, close } = await loadModules()
    try {
      const journalHtml = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
          activeRoute: 'journal',
        }),
      )

      const journalMatches = journalHtml.match(/>Journal<\/span>/g) ?? []
      assert.equal(journalMatches.length, 1, 'Expected exactly one Journal sidebar item')

      assert.equal(
        (journalHtml.match(/aria-current="page"/g) ?? []).length,
        1,
        'Expected exactly one active nav item on journal',
      )
      assert.match(journalHtml, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Journal<\/span><\/button>/s)
      assert.doesNotMatch(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?Dashboard<\/span><\/button>/s)
      assert.doesNotMatch(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?Trades<\/span><\/button>/s)
      assert.doesNotMatch(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?Journal<\/span><\/button>/s)

      // Other placeholder items remain disabled
      assert.match(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?Analytics<\/span><\/button>/s)
      assert.match(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?AI Mentor<\/span><\/button>/s)
      assert.match(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?Reports<\/span><\/button>/s)
      assert.match(journalHtml, /<button[^>]*disabled(?:="")?[^>]*>(?:(?!<\/button>).)*?Settings<\/span><\/button>/s)

      // Verify Dashboard and Trades active states still work cleanly
      const dashboardHtml = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
          activeRoute: 'dashboard',
        }),
      )
      assert.equal((dashboardHtml.match(/aria-current="page"/g) ?? []).length, 1)
      assert.match(dashboardHtml, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Dashboard<\/span><\/button>/s)
      assert.doesNotMatch(dashboardHtml, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Journal<\/span><\/button>/s)

      const tradesHtml = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
          activeRoute: 'trades',
        }),
      )
      assert.equal((tradesHtml.match(/aria-current="page"/g) ?? []).length, 1)
      assert.match(tradesHtml, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Trades<\/span><\/button>/s)
      assert.doesNotMatch(tradesHtml, /<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\/button>).)*?Journal<\/span><\/button>/s)
    } finally {
      await close()
    }
  })
})
