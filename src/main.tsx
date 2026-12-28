import { createRoot } from 'react-dom/client';
import { APP_NAME } from './config';
import { App } from './ui/App';
import './ui/stage/stage.css';
import './ui/style.css';
import './ui/practice.css';
import './ui/home.css';
import './ui/scan/scan.css';

document.title = APP_NAME;
createRoot(document.getElementById('root')!).render(<App />);
