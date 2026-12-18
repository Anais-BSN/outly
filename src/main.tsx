import { getHostBaseUrl } from './services/api';

// ============================================================================
// 1. Intercepteur global de window.fetch pour l'environnement mobile natif
// ============================================================================
if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let urlString = '';
    let isRequestInstance = false;

    if (typeof input === 'string') {
      urlString = input;
    } else if (input instanceof URL) {
      urlString = input.toString();
    } else if (typeof Request !== 'undefined' && input instanceof Request) {
      urlString = input.url;
      isRequestInstance = true;
    }

    const origin = window.location?.origin || '';
    const isNativeWrapper = Boolean(
      (window as any).Capacitor?.isNativePlatform?.() ||
      origin.startsWith('capacitor://') ||
      origin.startsWith('ionic://') ||
      origin.startsWith('file://')
    );

    let targetUrl = urlString;

    // Réécriture uniquement sur mobile natif Capacitor (sur le web, on reste strictement sur window.location.origin)
    if (isNativeWrapper) {
      const hostBase = getHostBaseUrl();
      if (urlString.startsWith('/api')) {
        targetUrl = `${hostBase}${urlString}`;
      } else if (urlString.startsWith('api/')) {
        targetUrl = `${hostBase}/${urlString}`;
      } else if (
        urlString.includes('capacitor://localhost/api') ||
        urlString.includes('ionic://localhost/api') ||
        urlString.includes('localhost/api')
      ) {
        targetUrl = urlString
          .replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api/, `${hostBase}/api`)
          .replace(/^capacitor:\/\/localhost\/api/, `${hostBase}/api`)
          .replace(/^ionic:\/\/localhost\/api/, `${hostBase}/api`);
      }
    }

    if (targetUrl !== urlString) {
      if (isRequestInstance) {
        const newRequest = new Request(targetUrl, input as Request);
        return originalFetch(newRequest, init);
      }
      return originalFetch(targetUrl, init);
    }

    return originalFetch(input, init);
  };
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { TestAccessGate } from './components/TestAccessGate.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TestAccessGate>
      <App />
    </TestAccessGate>
  </StrictMode>,
);
