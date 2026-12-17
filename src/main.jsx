import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './components/AuthProvider'
import { configurationOk } from './lib/supabase'
import ConfigurationManquante from './components/ConfigurationManquante'
import './polices'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {configurationOk ? (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : <ConfigurationManquante />}
  </StrictMode>,
)
