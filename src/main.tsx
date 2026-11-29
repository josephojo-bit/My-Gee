import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {registerServiceWorker} from './lib/serviceWorker.ts';

registerServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
