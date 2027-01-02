import { lazy, Suspense, useEffect, useState } from 'react'
import type { AppWorkspaceRoute } from './components/dashboard/DashboardSidebar.tsx'
import { WorkspaceSidebarProvider } from './components/dashboard/WorkspaceSidebarContext.tsx'
import { useAuthRoute } from './hooks/useAuthRoute.ts'
import { useAuthSession } from './hooks/useAuthSession.ts'
import { LandingPage } from './pages/LandingPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SignupPage } from './pages/SignupPage.tsx'
import type { TradesPageSnapshot } from './pages/TradesPage.tsx'
import { authService } from './services/authService.ts'
import type { TradesViewSnapshot } from './services/tradesOrchestrator.ts'
import type { AuthNotice } from './types/auth.ts'
import {
  isProtectedRoute,
  resolveProtectedRouteView,
} from './utils/authRoute.ts'

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage.tsx').then((m) => ({ default: m.DashboardPage })),
)
const TradesPage = lazy(() =>
  import('./pages/TradesPage.tsx').then((m) => ({ default: m.TradesPage })),
)
const TradeDetailsPage = lazy(() =>
  import('./pages/TradeDetailsPage.tsx').then((m) => ({ default: m.TradeDetailsPage })),
)
const EditTradePage = lazy(() =>
  import('./pages/EditTradePage.tsx').then((m) => ({ default: m.EditTradePage })),
)
const AddTradePage = lazy(() =>
  import('./pages/AddTradePage.tsx').then((m) => ({ default: m.AddTradePage })),
)
const JournalPage = lazy(() =>
  import('./pages/JournalPage.tsx').then((m) => ({ default: m.JournalPage })),
)
const EditJournalPage = lazy(() =>
  import('./pages/EditJournalPage.tsx').then((m) => ({ default: m.EditJournalPage })),
)

function RouteLoadingFallback({ label = 'Loading workspace...' }: { label?: string }) {
  return (
    <div className="dash-auth-loading" role="status" aria-live="polite">
      <div className="dash-auth-loading__spinner" aria-hidden="true" />
      <p className="dash-auth-loading__text">{label}</p>
    </div>
  )
}

function App() {
  const {
    route,
    tradeId,
    editOrigin,
    navigate,
    navigateToTradeDetails,
    navigateToEditTrade,
    navigateToJournalTrade,
    navigateToEditJournal,
    openLogin,
    openSignup,
    openDashboard,
    closeAuth,
  } = useAuthRoute()
  const authState = useAuthSession()
  const [loginNotice, setLoginNotice] = useState<AuthNotice | null>(null)
  const [tradesSnapshot, setTradesSnapshot] = useState<TradesPageSnapshot | null>(null)
  const [journalSnapshot, setJournalSnapshot] = useState<TradesViewSnapshot | null>(null)
  const [tradeDetailNotice, setTradeDetailNotice] = useState<string | null>(null)
  const [previousWorkspaceRoute, setPreviousWorkspaceRoute] = useState<
    Exclude<AppWorkspaceRoute, 'add-trade'>
  >('trades')
  const isAuthOpen = route === 'login' || route === 'signup'
  const protectedView = resolveProtectedRouteView(route, authState)

  useEffect(() => {
    void authService.initializeSession()
  }, [])

  useEffect(() => {
    if (isProtectedRoute(route) && protectedView === 'redirect-landing') {
      navigate('landing', { replace: true })
    }
  }, [route, protectedView, navigate])

  const handleCloseAuth = () => {
    setLoginNotice(null)
    closeAuth()
  }

  const handleOpenLogin = () => {
    setLoginNotice(null)
    openLogin()
  }

  const handleOpenSignup = () => {
    setLoginNotice(null)
    openSignup()
  }

  const handleSignupSuccess = (message: string) => {
    setLoginNotice({ tone: 'success', message })
    openLogin()
  }

  const handleLoginSuccess = () => {
    setLoginNotice(null)
    openDashboard()
  }

  const handleNavigate = (sectionId: string) => {
    if (sectionId === 'home' || sectionId === 'features') {
      return
    }
    // Navigation hooks prepared for future sections/pages (How It Works, FAQ)
  }

  if (isProtectedRoute(route)) {
    if (protectedView === 'loading' || protectedView === 'redirect-landing') {
      return (
        <RouteLoadingFallback
          label={protectedView === 'loading' ? 'Restoring your session...' : 'Redirecting...'}
        />
      )
    }

    const handleWorkspaceNavigate = (next: AppWorkspaceRoute) => {
      setTradeDetailNotice(null)
      if (next === 'add-trade') {
        if (route === 'dashboard' || route === 'trades' || route === 'journal') {
          setPreviousWorkspaceRoute(route)
        } else if (route === 'journal-trade' || route === 'journal-edit') {
          setPreviousWorkspaceRoute('journal')
        } else if (route === 'trade-details' || route === 'trade-edit') {
          setPreviousWorkspaceRoute('trades')
        }
        navigate('add-trade')
        return
      }
      setPreviousWorkspaceRoute(next)
      if (next === 'dashboard') {
        openDashboard()
        return
      }
      navigate(next)
    }

    const wrapLazy = (element: React.ReactNode) => (
      <WorkspaceSidebarProvider>
        <Suspense fallback={<RouteLoadingFallback />}>{element}</Suspense>
      </WorkspaceSidebarProvider>
    )

    if (route === 'add-trade') {
      return wrapLazy(
        <AddTradePage
          user={authState.user}
          onNavigate={handleWorkspaceNavigate}
          onCancel={() => {
            setTradeDetailNotice(null)
            navigate(previousWorkspaceRoute)
          }}
          onSaved={(created, uploadedScreenshotCount = 0) => {
            const screenshotSuffix =
              uploadedScreenshotCount > 0
                ? ` with ${uploadedScreenshotCount} ${
                    uploadedScreenshotCount === 1 ? 'screenshot' : 'screenshots'
                  }`
                : ''
            setTradeDetailNotice(
              `Trade #${created.tradeNumber} (${created.instrument}) created successfully${screenshotSuffix}.`,
            )
            navigateToTradeDetails(created.id, { replace: true })
          }}
        />,
      )
    }

    if (route === 'trade-edit') {
      return wrapLazy(
        <EditTradePage
          key={tradeId ?? 'invalid'}
          tradeId={tradeId ?? ''}
          editOrigin={editOrigin}
          user={authState.user}
          onNavigate={handleWorkspaceNavigate}
          onBackToTrades={() => {
            setTradeDetailNotice(null)
            navigate('trades')
          }}
          onCancel={() => {
            setTradeDetailNotice(null)
            if (editOrigin === 'dashboard') {
              navigate('dashboard')
            } else if (editOrigin === 'trades') {
              navigate('trades')
            } else if (tradeId) {
              navigateToTradeDetails(tradeId)
            } else {
              navigate('trades')
            }
          }}
          onSaved={(updated) => {
            if (editOrigin === 'dashboard') {
              setTradeDetailNotice(null)
              navigate('dashboard', { replace: true })
              return
            }
            if (editOrigin === 'trades') {
              setTradeDetailNotice(null)
              navigate('trades', { replace: true })
              return
            }
            setTradeDetailNotice(
              `Trade #${updated.tradeNumber} (${updated.instrument}) updated successfully.`,
            )
            navigateToTradeDetails(updated.id, { replace: true })
          }}
        />,
      )
    }

    if (route === 'trade-details') {
      return wrapLazy(
        <TradeDetailsPage
          key={tradeId ?? 'invalid'}
          tradeId={tradeId ?? ''}
          user={authState.user}
          timezone={tradesSnapshot?.timezone ?? 'UTC'}
          notice={tradeDetailNotice}
          onDismissNotice={() => setTradeDetailNotice(null)}
          onNavigate={handleWorkspaceNavigate}
          onBackToTrades={() => {
            setTradeDetailNotice(null)
            navigate('trades')
          }}
          onEditTrade={(id) => {
            setTradeDetailNotice(null)
            navigateToEditTrade(id, { origin: 'trade-details' })
          }}
        />,
      )
    }

    if (route === 'journal-edit') {
      return wrapLazy(
        <EditJournalPage
          key={tradeId ?? 'invalid'}
          tradeId={tradeId ?? ''}
          user={authState.user}
          onNavigate={handleWorkspaceNavigate}
          onBackToJournal={() => {
            setTradeDetailNotice(null)
            navigate('journal')
          }}
          onCancel={() => {
            setTradeDetailNotice(null)
            if (tradeId) {
              navigateToJournalTrade(tradeId)
            } else {
              navigate('journal')
            }
          }}
        />,
      )
    }

    if (route === 'journal' || route === 'journal-trade') {
      return wrapLazy(
        <JournalPage
          user={authState.user}
          selectedTradeId={route === 'journal-trade' ? tradeId : null}
          initialSnapshot={journalSnapshot}
          onSnapshotChange={setJournalSnapshot}
          onSelectTrade={(id, options) => {
            setTradeDetailNotice(null)
            navigateToJournalTrade(id, options)
          }}
          onEditJournal={(id) => {
            setTradeDetailNotice(null)
            navigateToEditJournal(id)
          }}
          onNavigate={handleWorkspaceNavigate}
        />,
      )
    }

    if (route === 'trades') {
      return wrapLazy(
        <TradesPage
          user={authState.user}
          initialSnapshot={tradesSnapshot}
          onSnapshotChange={setTradesSnapshot}
          onViewTradeDetails={(id) => {
            setTradeDetailNotice(null)
            navigateToTradeDetails(id)
          }}
          onEditTrade={(id) => {
            setTradeDetailNotice(null)
            navigateToEditTrade(id, { origin: 'trades' })
          }}
          onNavigate={handleWorkspaceNavigate}
        />,
      )
    }

    return wrapLazy(
      <DashboardPage
        user={authState.user}
        onNavigate={handleWorkspaceNavigate}
        onViewTrade={(id) => {
          setTradeDetailNotice(null)
          navigateToTradeDetails(id)
        }}
        onEditTrade={(id) => {
          setTradeDetailNotice(null)
          navigateToEditTrade(id, { origin: 'dashboard' })
        }}
      />,
    )
  }

  return (
    <>
      <div
        className="app-landing-layer"
        inert={isAuthOpen}
        aria-hidden={isAuthOpen ? true : undefined}
      >
        <LandingPage
          onLoginClick={handleOpenLogin}
          onGetStartedClick={handleOpenSignup}
          onNavigate={handleNavigate}
        />
      </div>

      {route === 'login' && (
        <LoginPage
          onClose={handleCloseAuth}
          onSwitchToSignup={handleOpenSignup}
          initialNotice={loginNotice}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {route === 'signup' && (
        <SignupPage
          onClose={handleCloseAuth}
          onSwitchToLogin={handleOpenLogin}
          onSignupSuccess={handleSignupSuccess}
        />
      )}
    </>
  )
}

export default App
