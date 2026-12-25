import { LandingPage } from './pages/LandingPage.tsx'

function App() {
  const handleLoginClick = () => {
    // Prepared for future Login page / authentication route integration
  }

  const handleGetStartedClick = () => {
    // Prepared for future Signup route integration
  }

  const handleNavigate = (sectionId: string) => {
    if (sectionId === 'home' || sectionId === 'features') {
      return
    }
    // Navigation hooks prepared for future sections/pages (How It Works, FAQ)
  }

  return (
    <LandingPage
      onLoginClick={handleLoginClick}
      onGetStartedClick={handleGetStartedClick}
      onNavigate={handleNavigate}
    />
  )
}

export default App
