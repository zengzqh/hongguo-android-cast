import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/noto-sans-sc';
import './style.css';
import './account.css';

createRoot(document.getElementById('root')).render(<App />);
