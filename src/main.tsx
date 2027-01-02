import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/variables.css'
import './styles/global.css'
import './styles/landing.css'
import './styles/auth.css'
import './styles/dashboard.css'
import './styles/trades.css'
import './styles/tradeDetails.css'
import './styles/tradeEdit.css'
import './styles/addTrade.css'
import './styles/journal.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
