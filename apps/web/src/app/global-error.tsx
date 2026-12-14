'use client';

import { useEffect } from 'react';

/**
 * Root-level error boundary (PRD E10-03).
 * Catches errors in the root layout and any uncaught rendering errors.
 * Must be a minimal client component — cannot import app-level components
 * because the root layout may have failed to render.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[GlobalError]', error);
    const reporter = (window as Window & {
      __reportError?: (err: Error) => void;
    }).__reportError;
    if (reporter) reporter(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: 'system-ui, -apple-system, sans-serif',
          background: '#f8f6f0',
          color: '#1a1a1a',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          margin: 0,
        }}
      >
        <div
          style={{
            maxWidth: '28rem',
            width: '100%',
            background: 'white',
            border: '1px solid rgba(26,26,26,0.12)',
            borderRadius: '0.75rem',
            padding: '2rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <span style={{ fontSize: '1.5rem' }}>⚠️</span>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
              KanjiHanzi Studio
            </h1>
          </div>
          <p style={{ margin: '0 0 1.5rem', lineHeight: 1.5, color: '#4a4a4a' }}>
            We hit a critical error loading the application. Your learning progress
            is safely stored in your browser. Please try reloading.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={reset}
              style={{
                padding: '0.5rem 1rem',
                background: '#1a1a1a',
                color: 'white',
                border: 'none',
                borderRadius: '0.375rem',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '0.5rem 1rem',
                background: 'transparent',
                color: '#1a1a1a',
                border: '1px solid rgba(26,26,26,0.2)',
                borderRadius: '0.375rem',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              Reload page
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
