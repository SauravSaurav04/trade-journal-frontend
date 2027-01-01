import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

async function loadModules() {
  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const sidebarState = await server.ssrLoadModule('/src/utils/sidebarState.ts')
    const sidebarContext = await server.ssrLoadModule(
      '/src/components/dashboard/WorkspaceSidebarContext.tsx',
    )
    const sidebarModule = await server.ssrLoadModule(
      '/src/components/dashboard/DashboardSidebar.tsx',
    )
    const authRoute = await server.ssrLoadModule('/src/utils/authRoute.ts')
    const dashboardPage = await server.ssrLoadModule('/src/pages/DashboardPage.tsx')
    const tradesPage = await server.ssrLoadModule('/src/pages/TradesPage.tsx')
    const tradeDetailsPage = await server.ssrLoadModule('/src/pages/TradeDetailsPage.tsx')
    const editTradePage = await server.ssrLoadModule('/src/pages/EditTradePage.tsx')
    const journalPage = await server.ssrLoadModule('/src/pages/JournalPage.tsx')
    const editJournalPage = await server.ssrLoadModule('/src/pages/EditJournalPage.tsx')

    return {
      sidebarState,
      WorkspaceSidebarProvider: sidebarContext.WorkspaceSidebarProvider,
      DashboardSidebar: sidebarModule.DashboardSidebar,
      authRoute,
      DashboardPage: dashboardPage.DashboardPage,
      TradesPage: tradesPage.TradesPage,
      TradeDetailsPage: tradeDetailsPage.TradeDetailsPage,
      EditTradePage: editTradePage.EditTradePage,
      JournalPage: journalPage.JournalPage,
      EditJournalPage: editJournalPage.EditJournalPage,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const SAMPLE_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  fullName: 'Saurav Kumar',
  email: 'saurav@example.com',
  createdAt: '2026-01-01T00:00:00Z',
}

const SAMPLE_TRADE_ID = '550e8400-e29b-41d4-a716-446655440000'

describe('Phase 1 collapsible sidebar state logic (toggle-only)', () => {
  it('starts collapsed by default and toggles cleanly between collapsed and pinned expanded states', async () => {
    const { sidebarState, close } = await loadModules()
    try {
      const initial = sidebarState.DEFAULT_SIDEBAR_STATE
      assert.deepEqual(initial, { isPinned: false })
      assert.equal(sidebarState.isSidebarExpanded(initial), false)

      const pinned = sidebarState.toggleSidebarPinned(initial)
      assert.deepEqual(pinned, { isPinned: true })
      assert.equal(sidebarState.isSidebarExpanded(pinned), true)

      const collapsed = sidebarState.toggleSidebarPinned(pinned)
      assert.deepEqual(collapsed, { isPinned: false })
      assert.equal(sidebarState.isSidebarExpanded(collapsed), false)
    } finally {
      await close()
    }
  })

  it('no longer exports automatic hover expansion helpers', async () => {
    const { sidebarState, close } = await loadModules()
    try {
      assert.equal('enterSidebarHover' in sidebarState, false)
      assert.equal('leaveSidebarHover' in sidebarState, false)
      assert.equal('supportsDesktopHover' in sidebarState, false)
      assert.equal('collapseSidebarAfterNavigation' in sidebarState, false)
    } finally {
      await close()
    }
  })

  it('provides accurate toggle metadata for collapsed and pinned states', async () => {
    const { sidebarState, close } = await loadModules()
    try {
      assert.deepEqual(sidebarState.getSidebarToggleMeta(false), {
        ariaLabel: 'Expand sidebar',
        title: 'Expand sidebar',
        visibleLabel: 'Pin sidebar',
      })
      assert.deepEqual(sidebarState.getSidebarToggleMeta(true), {
        ariaLabel: 'Collapse sidebar',
        title: 'Collapse sidebar',
        visibleLabel: 'Collapse',
      })
    } finally {
      await close()
    }
  })

  it('guards SPA brand link clicks against modifier keys and non-left clicks', async () => {
    const { sidebarState, close } = await loadModules()
    try {
      assert.equal(
        sidebarState.shouldHandleSpaLinkClick({
          button: 0,
          metaKey: false,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
          defaultPrevented: false,
        }),
        true,
      )

      for (const override of [
        { button: 1 },
        { metaKey: true },
        { ctrlKey: true },
        { shiftKey: true },
        { altKey: true },
        { defaultPrevented: true },
      ]) {
        assert.equal(
          sidebarState.shouldHandleSpaLinkClick({
            button: 0,
            metaKey: false,
            ctrlKey: false,
            shiftKey: false,
            altKey: false,
            defaultPrevented: false,
            ...override,
          }),
          false,
        )
      }
    } finally {
      await close()
    }
  })
})

describe('Phase 1 DashboardSidebar rendering & accessibility', () => {
  it('renders collapsed by default with tooltips, bottom toggle, clickable brand link, and no hover handlers', async () => {
    const { DashboardSidebar, authRoute, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(DashboardSidebar, {
          isMobileOpen: false,
          onCloseMobile: () => {},
          activeRoute: 'dashboard',
        }),
      )

      // Default collapsed state
      assert.match(html, /class="dash-sidebar-slot"/)
      assert.match(html, /data-sidebar-state="collapsed"/)
      assert.doesNotMatch(html, /dash-sidebar--expanded/)
      assert.doesNotMatch(html, /dash-sidebar--pinned/)

      // Brand link navigates to Dashboard with accessible label
      assert.match(
        html,
        new RegExp(
          `<a[^>]*href="${authRoute.ROUTE_PATHS.dashboard}"[^>]*class="dash-sidebar__brand-link"[^>]*aria-label="Go to Dashboard"[^>]*title="Go to Dashboard"`,
        ),
      )
      assert.match(html, /selfedge-logo/)

      // Bottom toggle button visible & accessible in collapsed mode
      assert.match(
        html,
        /<button[^>]*class="dash-sidebar__toggle"[^>]*aria-label="Expand sidebar"[^>]*aria-expanded="false"[^>]*aria-pressed="false"[^>]*title="Expand sidebar"/,
      )
      assert.match(html, />Pin sidebar<\/span>/)

      // Collapsed mode provides tooltips & aria-labels on enabled nav items
      assert.match(html, /aria-label="Dashboard"[^>]*title="Dashboard"/)
      assert.match(html, /aria-label="Trades"[^>]*title="Trades"/)
      assert.match(html, /aria-label="Journal"[^>]*title="Journal"/)

      // Existing tagline preserved
      assert.match(html, /Know your edge\. Trade with discipline\./)

      // Hover handlers removed from component source
      const sidebarSource = await readFile(
        new URL('../src/components/dashboard/DashboardSidebar.tsx', import.meta.url),
        'utf8',
      )
      assert.doesNotMatch(sidebarSource, /onMouseEnter|onMouseLeave/)
    } finally {
      await close()
    }
  })

  it('preserves pinned expanded state accurately via WorkspaceSidebarProvider', async () => {
    const { WorkspaceSidebarProvider, DashboardSidebar, close } = await loadModules()
    try {
      const pinnedHtml = renderToStaticMarkup(
        React.createElement(
          WorkspaceSidebarProvider,
          {
            initialState: { isPinned: true },
          },
          React.createElement(DashboardSidebar, {
            isMobileOpen: false,
            onCloseMobile: () => {},
            activeRoute: 'journal',
          }),
        ),
      )
      assert.match(pinnedHtml, /dash-sidebar--expanded/)
      assert.match(pinnedHtml, /dash-sidebar--pinned/)
      assert.match(pinnedHtml, /data-sidebar-state="pinned"/)
      assert.match(
        pinnedHtml,
        /class="dash-sidebar__toggle"[^>]*aria-label="Collapse sidebar"[^>]*aria-expanded="true"[^>]*aria-pressed="true"[^>]*title="Collapse sidebar"/,
      )
      assert.match(pinnedHtml, />Collapse<\/span>/)
      // Redundant title omitted on enabled nav items when labels are visible
      assert.doesNotMatch(pinnedHtml, /aria-label="Dashboard"[^>]*title="Dashboard"/)
    } finally {
      await close()
    }
  })

  it('renders the shared collapsible sidebar, brand link, and active route across all 6 workspace pages', async () => {
    const {
      WorkspaceSidebarProvider,
      DashboardPage,
      TradesPage,
      TradeDetailsPage,
      EditTradePage,
      JournalPage,
      EditJournalPage,
      close,
    } = await loadModules()

    try {
      const pages = [
        {
          name: 'Dashboard',
          activeLabel: 'Dashboard',
          element: React.createElement(DashboardPage, { user: SAMPLE_USER }),
        },
        {
          name: 'Trades',
          activeLabel: 'Trades',
          element: React.createElement(TradesPage, { user: SAMPLE_USER }),
        },
        {
          name: 'Trade Details',
          activeLabel: 'Trades',
          element: React.createElement(TradeDetailsPage, {
            tradeId: SAMPLE_TRADE_ID,
            user: SAMPLE_USER,
            timezone: 'UTC',
            onBackToTrades: () => {},
            onEditTrade: () => {},
          }),
        },
        {
          name: 'Edit Trade',
          activeLabel: 'Trades',
          element: React.createElement(EditTradePage, {
            tradeId: SAMPLE_TRADE_ID,
            user: SAMPLE_USER,
            onBackToTrades: () => {},
            onCancel: () => {},
            onSaved: () => {},
          }),
        },
        {
          name: 'Journal',
          activeLabel: 'Journal',
          element: React.createElement(JournalPage, {
            user: SAMPLE_USER,
            selectedTradeId: null,
          }),
        },
        {
          name: 'Edit Journal',
          activeLabel: 'Journal',
          element: React.createElement(EditJournalPage, {
            tradeId: SAMPLE_TRADE_ID,
            user: SAMPLE_USER,
            onBackToJournal: () => {},
            onCancel: () => {},
          }),
        },
      ]

      for (const page of pages) {
        const collapsedHtml = renderToStaticMarkup(
          React.createElement(WorkspaceSidebarProvider, null, page.element),
        )
        assert.match(collapsedHtml, /data-sidebar-state="collapsed"/, `${page.name} should default collapsed`)
        assert.match(
          collapsedHtml,
          /href="\/dashboard"[^>]*class="dash-sidebar__brand-link"[^>]*aria-label="Go to Dashboard"/,
          `${page.name} should include SelfEdge brand navigation link`,
        )
        assert.match(
          collapsedHtml,
          /class="dash-sidebar__toggle"/,
          `${page.name} should include bottom sidebar toggle button`,
        )
        assert.match(
          collapsedHtml,
          new RegExp(
            `<button[^>]*dash-nav-item--active[^>]*aria-current="page"[^>]*>(?:(?!<\\/button>).)*?${page.activeLabel}<\\/span><\\/button>`,
            's',
          ),
          `${page.name} should highlight ${page.activeLabel}`,
        )

        const pinnedHtml = renderToStaticMarkup(
          React.createElement(
            WorkspaceSidebarProvider,
            { initialState: { isPinned: true } },
            page.element,
          ),
        )
        assert.match(pinnedHtml, /data-sidebar-state="pinned"/, `${page.name} should preserve pinned state`)
      }
    } finally {
      await close()
    }
  })
})

describe('Phase 1 dashboard.css responsive & motion contracts', () => {
  it('defines collapsed 72px rail, pinned 248px layout, mobile drawer preservation, and reduced motion', async () => {
    const css = await readFile(new URL('../src/styles/dashboard.css', import.meta.url), 'utf8')
    assert.match(css, /--dash-sidebar-width:\s*72px;/)
    assert.match(css, /--dash-sidebar-width-expanded:\s*248px;/)
    assert.match(css, /\.dash-shell:has\(\.dash-sidebar--pinned\)/)
    assert.match(css, /grid-template-columns:\s*var\(--dash-sidebar-width\)\s+minmax\(0,\s*1fr\);/)
    assert.match(css, /@media\s*\(max-width:\s*960px\)[\s\S]*?\.dash-sidebar__toggle\s*\{\s*display:\s*none;/)
    assert.match(css, /@media\s*\(max-width:\s*960px\)[\s\S]*?\.dash-sidebar--open\s*\{\s*transform:\s*translateX\(0\);/)
    assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  })

  it('aligns sidebar brand divider and main header divider via shared --dash-header-height token', async () => {
    const css = await readFile(new URL('../src/styles/dashboard.css', import.meta.url), 'utf8')
    assert.match(css, /--dash-header-height:\s*68px;/)
    assert.match(css, /\.dash-sidebar\s*\{[^}]*padding:\s*0\s+12px\s+var\(--space-4\);/s)
    assert.match(css, /\.dash-sidebar__brand\s*\{[^}]*height:\s*var\(--dash-header-height\);/s)
    assert.match(css, /\.dash-header\s*\{[^}]*min-height:\s*var\(--dash-header-height\);/s)
    assert.match(css, /\.dash-header\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*center;/s)
    assert.match(css, /\.dash-header__bar\s*\{[^}]*width:\s*100%;/s)
  })

  it('prevents descender and right-edge clipping on the SelfEdge gradient wordmark', async () => {
    const landingCss = await readFile(new URL('../src/styles/landing.css', import.meta.url), 'utf8')
    assert.match(landingCss, /\.selfedge-logo__text\s*\{[^}]*line-height:\s*1\.2;/s)
    assert.match(landingCss, /\.selfedge-logo__edge\s*\{[^}]*padding:\s*0\s+0\.06em\s+0\.14em\s+0;/s)
    assert.match(landingCss, /\.selfedge-logo__edge\s*\{[^}]*margin-bottom:\s*-0\.14em;/s)
  })
})
