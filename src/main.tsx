import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// StrictMode double-invocation is disabled because the mailbox effect has
// external side-effects (creating real mail.tm accounts) that are not safe to
// run twice on mount.
createRoot(document.getElementById('root')!).render(<App />)
