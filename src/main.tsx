import {createRoot} from 'react-dom/client';
import 'katex/dist/katex.min.css';
import App from './App.tsx';
import './index.css';
import {registerServiceWorker} from './pwa/registerSw.ts';

createRoot(document.getElementById('root')!).render(<App />);
registerServiceWorker();
