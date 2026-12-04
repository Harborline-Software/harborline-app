import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { EmptyState, LoadingState } from '@harborline-software/ui-react'

// The platform stylesheet is a package export ("./style.css"). Importing it here - rather than
// copying rules into this app - is what keeps the two lanes visually identical.
import '@harborline-software/ui-react/style.css'

import { App, authorizationAdminConfigured } from './App'
import { createMockDataClient, installBlockData } from './blocks/blockData'

// The pages, the settings catalogue and the account come from the API mock node; the shell draws once they are installed, and the
// platform's page loading state until then. A failed read, or a failure installing what it answered, draws the alert, never a blank page.
// The dev server proxies /api/local-node to the node (vite.config.ts); a built bundle calls the configured origin. An unconfigured
// bundle reads nothing and draws the configuration error (ticket 153).
const root = createRoot(document.getElementById('root')!)
const client = createMockDataClient(import.meta.env.DEV ? '' : import.meta.env.VITE_AUTHORIZATION_API_ORIGIN ?? '')
if (!authorizationAdminConfigured) root.render(<StrictMode><App /></StrictMode>)
else {
  root.render(<LoadingState variant="page" label="Loading the app’s pages" />)
  client.read().then(data => {
    installBlockData(data, client)
    root.render(<StrictMode><App /></StrictMode>)
  }).catch((error: unknown) => root.render(<EmptyState variant="informational" role="alert" title="The app could not load its pages"
    description={`${error instanceof Error ? error.message : String(error)}. Start the API node in mock mode, then reload.`} />))
}
