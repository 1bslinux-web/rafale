import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@rafale/ui/themes.css';
import '@rafale/ui/styles.css';
import './app.css';
import { App } from './App';

const el = document.getElementById('root');
if (!el) throw new Error('index.html: missing #root element');
createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
