import React from 'react';
import {createRoot} from 'react-dom/client';
import BusinessIntroPage from './Pages/BusinessIntroPage';
import './index.css';

const root = createRoot(document.getElementById('root'));
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 45000);
const api = process.env.NODE_ENV === 'production'
  ? 'https://wheelsonroad-api.onrender.com' : 'http://localhost:5000';

// Start waking the rental service immediately, in parallel with the UI.
// Hand off this single public request to ApexProvider, never cache reservations.
window.worInitialFleet = {
  at: Date.now(),
  request: fetch(api + '/api/vehicles', {signal: controller.signal})
    .then(response => response.ok ? response.json() : null)
    .then(rows => Array.isArray(rows) ? rows : null)
    .catch(() => null)
    .finally(() => clearTimeout(timeout))
};

let app;
function preload() {
  if (!app) app = import('./App').catch(() => { app = null; return null; });
  return app;
}

async function enter() {
  if (!window.location.hash.startsWith('#trip?')) {
    window.history.replaceState(null, '', '#trip?');
  }
  root.render(<div style={{color:'white',padding:'8vh 6vw',font:'600 20px Arial'}} role="status">Opening WheelsOnRoad…</div>);
  const module = await preload();
  if (module) {
    const App = module.default;
    root.render(<App/>);
  } else {
    root.render(<div style={{color:'white',padding:'8vh 6vw'}} role="alert">Connection interrupted. <button onClick={()=>window.location.reload()}>Reload fleet</button></div>);
  }
}

if (window.location.hash.startsWith('#trip?') || document.documentElement.classList.contains('direct')) {
  enter();
} else {
  root.render(<BusinessIntroPage onExploreWheelsOnRoad={enter}/>);
  // Fetch the booking UI while the visitor watches the video.
  if (window.requestIdleCallback) window.requestIdleCallback(preload, {timeout: 800});
  else setTimeout(preload, 250);
}
