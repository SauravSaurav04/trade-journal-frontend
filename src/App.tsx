import { useAuthRoute } from './hooks/useAuthRoute.ts'
import { LandingPage } from './pages/LandingPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SignupPage } from './pages/SignupPage.tsx'

function App() {
  const { route, openLogin, openSignup, closeAuth } = useAuthRoute()
  const isAuthOpen = route === 'login' || route === 'signup'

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
          onLoginClick={openLogin}
          onGetStartedClick={openSignup}
          onNavigate={handleNavigate}
        />
      </div>

      {route === 'login' && (
        <LoginPage onClose={closeAuth} onSwitchToSignup={openSignup} />
      )}

      {route === 'signup' && (
        <SignupPage onClose={closeAuth} onSwitchToLogin={openLogin} />
      )}
    </>
  )
}

export default App
