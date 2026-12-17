import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/styles/app.css';
import App from './ui/App';
import { AppError, ErrorBoundary } from './ui/ErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback={(e) => <AppError error={e} />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
