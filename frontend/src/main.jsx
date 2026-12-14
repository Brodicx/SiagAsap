import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import NotFoundPage from './components/NotFoundPage.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {['/', '/index.html'].includes(window.location.pathname) ? <App /> : <NotFoundPage />}
  </StrictMode>,
)
