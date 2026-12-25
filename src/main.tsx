import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { readReleaseData, ReleaseDataContext } from './lib/releaseData'

const root = document.getElementById('root')!

const app = (
  <StrictMode>
    <ReleaseDataContext value={readReleaseData(document)}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </ReleaseDataContext>
  </StrictMode>
)

// Take over the static HTML when it was made for this address. It was not on the 404 page and on
// addresses that redirect, and the development server has none.
if (root.dataset.page === window.location.pathname) {
  hydrateRoot(root, app)
} else {
  createRoot(root).render(app)
}
