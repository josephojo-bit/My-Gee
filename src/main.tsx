import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initOneSignal} from './lib/oneSignal.ts';
import {registerServiceWorker} from './lib/serviceWorker.ts';

registerServiceWorker();
void initOneSignal();

createRoot(document.getElementById('root')!).render(<App />);
