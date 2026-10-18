import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// @ts-expect-error CSS is loaded by the bundler and has no TypeScript declarations.
import './index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
