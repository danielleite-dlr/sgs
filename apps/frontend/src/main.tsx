import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/globals.css';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { installGlobalErrorReporter } from './lib/error-reporter';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in DOM');
}

// Quick 261209-log: erro solto e promise rejeitada viram linha no log de plataforma.
installGlobalErrorReporter();

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
