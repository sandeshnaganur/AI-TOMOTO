import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n/I18nContext';
import './styles/global.css';
// Page-specific styles are owned by the pages module.
import './styles/pages.css';
import './styles/app.css';
import './styles/enhancements.css';
import './styles/i18n.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>,
);
