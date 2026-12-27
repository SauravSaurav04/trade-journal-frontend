import { useEffect, useState } from 'react'
import { useAuthRoute } from './hooks/useAuthRoute.ts'
import { LandingPage } from './pages/LandingPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SignupPage } from './pages/SignupPage.tsx'
import { authService } from './services/authService.ts'
import type { AuthNotice } from './types/auth.ts'

function App() {
  const { route, openLogin, openSignup, closeAuth } = useAuthRoute()
  const [loginNotice, setLoginNotice] = useState<AuthNotice | null>(null)
  const isAuthOpen = route === 'login' || route === 'signup'

  useEffect(() => {
    void authService.initializeSession()
  }, [])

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
    closeAuth()
  }

  const handleNavigate = (sectionId: string) => {
    if (sectionId === 'home' || sectionId === 'features') {
      return
    }
    // Navigation hooks prepared for future sections/pages (How It Works, FAQ)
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
