import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/noto-sans-sc';
import './style.css';
import './account.css';
// Keep after the base sheets: fallbacks for old WebViews (Android 6) override layout only when needed.
import './legacy.css';
import './live.css';
import { markLegacyFeatures } from './legacy-features.js';

markLegacyFeatures();

createRoot(document.getElementById('root')).render(<App />);
