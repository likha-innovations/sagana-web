import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { logger } from '@sagana/shared/lib/logger'
import { Providers } from '@/providers'
import App from './App'
import './index.css'

logger.bootstrap('Sagana Superadmin Console initialized')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>
)
