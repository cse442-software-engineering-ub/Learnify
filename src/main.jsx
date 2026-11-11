import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { matchPath } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { comingSoonPaths } from './pages/coming-soon/coming-soon-routes'

// Accept emailed reset links and direct page URLs alongside hash links.
const baseUrl = import.meta.env.BASE_URL
const directPath = window.location.pathname.startsWith(baseUrl)
  ? window.location.pathname.slice(baseUrl.length)
  : ''
if (!window.location.hash && /^(forgot-password|reset-password|join-course)\/?$/.test(directPath)) {
  window.history.replaceState(null, '', `${baseUrl}#/${directPath.replace(/\/$/, '')}${window.location.search}`)
} else if (!window.location.hash && /^discussion_(pages|posts)\/\d+(?:\/(?:(?:settings|create_post)\.html|\d+|post\/\d+))?\/?$/.test(directPath)) {
  window.history.replaceState(null, '', `${baseUrl}${window.location.search}#/${directPath}`)
} else if (!window.location.hash && /^discussion\/create\/?$/.test(directPath)) {
  window.history.replaceState(null, '', `${baseUrl}${window.location.search}#/discussion/create`)
} else if (!window.location.hash && /^(create-quiz|quizzes)\/?$/.test(directPath)) {
  window.history.replaceState(null, '', `${baseUrl}${window.location.search}#/${directPath.replace(/\/$/, '')}`)
} else if (!window.location.hash && comingSoonPaths.some((path) => matchPath(path, `/${directPath}`))) {
  window.history.replaceState(null, '', `${baseUrl}${window.location.search}#/${directPath.replace(/\/$/, '')}`)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
