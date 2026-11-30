import { mountSignalDrift } from './ui/app';
import './styles.css';

const app = document.getElementById('app');
if (app) {
  mountSignalDrift(app);
}
