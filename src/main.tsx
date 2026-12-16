import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initPWAInstallListeners} from './hooks/usePWAInstall.ts';
import {initOneSignal} from './lib/oneSignal.ts';
import {registerServiceWorker} from './lib/serviceWorker.ts';

initPWAInstallListeners();
registerServiceWorker();
void initOneSignal();

createRoot(document.getElementById('root')!).render(<App />);
