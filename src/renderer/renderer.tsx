import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@fontsource-variable/inter/index.css';
import './styles.css';
import './theme.css';
import './tillgrove.css';
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
