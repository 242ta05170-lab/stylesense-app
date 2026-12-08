import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { StyleSenseProvider } from './context/StyleSenseContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <StyleSenseProvider>
      <App />
    </StyleSenseProvider>
  </ErrorBoundary>
);
