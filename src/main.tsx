import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { initPwaAutoUpdate } from './services/pwaUpdate.ts';
import { initAutoFullscreen } from './services/fullscreen.ts';
import './index.css';

if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      regs.forEach((reg) => {
        const scriptUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
        if (scriptUrl.includes('dev-sw.js')) {
          void reg.unregister();
        }
      });
    })
    .catch(() => {});
}

initPwaAutoUpdate();
initAutoFullscreen();

createRoot(document.getElementById('root')!).render(<App />);
