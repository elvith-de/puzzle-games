import './style.css';
import { getAppInfo } from './app';
import { createDemoPuzzle, getFormatOptions, parseFormat } from './ui/grid';
import { renderGrid } from './ui/grid-dom';
import { installThemeToggle } from './ui/theme-dom';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App-Element #app fehlt.');
}

const info = getAppInfo();
const main = document.createElement('main');
main.className = 'app-shell';

const header = document.createElement('header');
header.className = 'app-header';
const headingGroup = document.createElement('div');
headingGroup.className = 'heading-group';
const heading = document.createElement('h1');
heading.textContent = info.title;
const status = document.createElement('p');
status.className = 'app-status';
status.textContent = info.status;
headingGroup.append(heading, status);

const themeButton = document.createElement('button');
themeButton.type = 'button';
themeButton.className = 'theme-toggle';
header.append(headingGroup, themeButton);

const controls = document.createElement('div');
controls.className = 'controls';
const formatLabel = document.createElement('label');
formatLabel.htmlFor = 'format-select';
formatLabel.textContent = 'Feldformat';
const formatSelect = document.createElement('select');
formatSelect.id = 'format-select';
formatSelect.className = 'format-select';
for (const option of getFormatOptions()) {
  const element = document.createElement('option');
  element.value = option.value;
  element.textContent = option.label;
  formatSelect.append(element);
}
controls.append(formatLabel, formatSelect);

const description = document.createElement('p');
description.id = 'grid-description';
description.className = 'grid-description';
description.textContent =
  'Vorgaben sind fett, doppelt umrandet und mit einem Punkt markiert. Bei großen Formaten lässt sich das Feld horizontal scrollen.';
const gridRegion = document.createElement('section');
gridRegion.className = 'grid-region';
gridRegion.setAttribute('aria-label', 'Binairo-Darstellungsvorschau');
gridRegion.setAttribute('aria-describedby', description.id);

main.append(header, controls, description, gridRegion);
app.replaceChildren(main);

const render = (): void => {
  renderGrid(gridRegion, createDemoPuzzle(parseFormat(formatSelect.value)));
};
formatSelect.addEventListener('change', render);
render();

installThemeToggle(
  themeButton,
  document.documentElement,
  window.matchMedia('(prefers-color-scheme: dark)'),
);
