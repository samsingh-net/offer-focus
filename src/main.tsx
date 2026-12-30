import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { forwardTo, takeOver } from './address';
import { browser as storage } from './storage';
import './styles.css';

const forward = forwardTo(window.location.hostname, window.location.hash, storage);
const root = document.getElementById('root');
if (forward) {
  window.location.replace(forward);
} else if (root) {
  if (takeOver(window.location.hash, storage)) window.history.replaceState(null, '', window.location.pathname);
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
