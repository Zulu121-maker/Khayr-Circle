import { createRoot } from 'react-dom/client';

import { bootstrapDemoTransport } from '@/demo/demo-router';
import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';

import './index.css';

// Synchronously initialize fail-closed demo transport before React mounts
// so browser refreshes and direct member-route loads never leak to production APIs.
bootstrapDemoTransport();

createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
