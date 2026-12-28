import './style.css';
import { getAppInfo } from './app';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App-Element #app fehlt.');
}

const info = getAppInfo();
const main = document.createElement('main');
const heading = document.createElement('h1');
const status = document.createElement('p');

main.className = 'app-shell';
heading.textContent = info.title;
status.textContent = info.status;
main.append(heading, status);
app.append(main);
