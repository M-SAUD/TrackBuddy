import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './theme.css';
function ThemeBoot(){useEffect(()=>{void window.ledgerApi.preferences.theme().then((result)=>{if(result.ok)document.documentElement.dataset.theme=result.data})},[]);return <App/>}
createRoot(document.getElementById('root')!).render(<StrictMode><ThemeBoot /></StrictMode>);
