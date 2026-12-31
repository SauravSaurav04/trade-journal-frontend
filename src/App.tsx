import { useEffect, useState } from 'react'
import { useAuthRoute } from './hooks/useAuthRoute.ts'
import { useAuthSession } from './hooks/useAuthSession.ts'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { LandingPage } from './pages/LandingPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SignupPage } from './pages/SignupPage.tsx'
import { authService } from './services/authService.ts'
import type { AuthNotice } from './types/auth.ts'
import { resolveProtectedRouteView } from './utils/authRoute.ts'

function App() {
  const { route, navigate, openLogin, openSignup, openDashboard, closeAuth } = useAuthRoute()
  const authState = useAuthSession()
  const [loginNotice, setLoginNotice] = useState<AuthNotice | null>(null)
  const isAuthOpen = route === 'login' || route === 'signup'
  const protectedView = resolveProtectedRouteView(route, authState)

  useEffect(() => {
    void authService.initializeSession()
  }, [])

  useEffect(() => {
    if (route === 'dashboard' && protectedView === 'redirect-landing') {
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

  if (route === 'dashboard') {
    if (protectedView === 'loading' || protectedView === 'redirect-landing') {
      return (
        <div className="dash-auth-loading" role="status" aria-live="polite">
          <div className="dash-auth-loading__spinner" aria-hidden="true" />
          <p className="dash-auth-loading__text">
            {protectedView === 'loading' ? 'Restoring your session...' : 'Redirecting...'}
          </p>
        </div>
      )
    }

    return <DashboardPage user={authState.user} />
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
