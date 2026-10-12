import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Accept direct discussion URLs alongside existing hash links.
const baseUrl = import.meta.env.BASE_URL
const directPath = window.location.pathname.startsWith(baseUrl)
  ? window.location.pathname.slice(baseUrl.length)
  : ''
if (!window.location.hash && /^discussion_(pages|posts)\/\d+(?:\/settings\.html)?\/?$/.test(directPath)) {
  window.history.replaceState(null, '', `${baseUrl}${window.location.search}#/${directPath}`)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
