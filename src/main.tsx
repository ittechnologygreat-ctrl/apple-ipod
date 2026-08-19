// Patch window.fetch getter-only restriction in iframe environments
try {
  if (typeof window !== 'undefined' && window.fetch) {
    const origFetch = window.fetch.bind(window);
    let _fetch = origFetch;
    Object.defineProperty(window, 'fetch', {
      configurable: true,
      enumerable: true,
      get: () => _fetch,
      set: (v) => {
        _fetch = v;
      },
    });
  }
} catch (e) {
  console.warn('Fetch property patch error:', e);
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
