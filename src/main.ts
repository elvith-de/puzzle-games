import './style.css';
import { getAppInfo } from './app';
import { createCatalogLoader } from './game/catalog-loader';
import { IndexedDbProgressStore } from './persistence/indexed-db';
import { createDailyGameController } from './ui/daily-game';
import { createFreeGameController } from './ui/free-game';
import { getFormatOptions } from './ui/grid';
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

const modeControls = document.createElement('div');
modeControls.className = 'controls mode-controls';
const modeLabel = document.createElement('label');
modeLabel.htmlFor = 'mode-select';
modeLabel.textContent = 'Spielmodus';
const modeSelect = document.createElement('select');
modeSelect.id = 'mode-select';
modeSelect.className = 'mode-select';
for (const option of [
  { value: 'free', label: 'Freies Spiel' },
  { value: 'daily', label: 'Tagesrätsel' },
]) {
  const element = document.createElement('option');
  element.value = option.value;
  element.textContent = option.label;
  modeSelect.append(element);
}
const modeField = document.createElement('div');
modeField.className = 'control-field';
modeField.append(modeLabel, modeSelect);
modeControls.append(modeField);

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

const formatField = document.createElement('div');
formatField.className = 'control-field';
formatField.append(formatLabel, formatSelect);

const difficultyLabel = document.createElement('label');
difficultyLabel.htmlFor = 'difficulty-select';
difficultyLabel.textContent = 'Schwierigkeit';
const difficultySelect = document.createElement('select');
difficultySelect.id = 'difficulty-select';
difficultySelect.className = 'difficulty-select';

const difficultyField = document.createElement('div');
difficultyField.className = 'control-field';
difficultyField.append(difficultyLabel, difficultySelect);

const startButton = document.createElement('button');
startButton.type = 'button';
startButton.className = 'start-button';
startButton.textContent = 'Rätsel starten';
controls.append(formatField, difficultyField, startButton);

const dailyPanel = document.createElement('section');
dailyPanel.className = 'daily-panel';
dailyPanel.hidden = true;
dailyPanel.setAttribute('role', 'group');
dailyPanel.setAttribute('aria-label', 'Tagesrätsel');
const dailyDate = document.createElement('p');
dailyDate.className = 'daily-date';
const dailyFormat = document.createElement('p');
dailyFormat.className = 'daily-format';
const dailyCompletion = document.createElement('p');
dailyCompletion.className = 'daily-completion';
dailyPanel.append(dailyDate, dailyFormat, dailyCompletion);

const help = document.createElement('details');
help.className = 'game-help';
const helpSummary = document.createElement('summary');
helpSummary.textContent = 'Spielhilfe und Tastatur';

const description = document.createElement('p');
description.id = 'grid-description';
description.className = 'grid-description';
description.textContent =
  'Tastatur: Pfeiltasten bewegen zwischen Feldern, Enter oder Leertaste ändert ein eigenes Feld. Eigene Felder: leer → 🐛 → 🦋 → leer. Vorgaben sind fett, doppelt umrandet und gesperrt. Konflikte erscheinen zwei Sekunden nach der letzten Eingabe.';
help.append(helpSummary, description);

const sessionControls = document.createElement('div');
sessionControls.className = 'session-controls';
const metrics = document.createElement('div');
metrics.className = 'game-metrics';
metrics.setAttribute('role', 'group');
metrics.setAttribute('aria-label', 'Spielstand');
const timer = document.createElement('span');
timer.id = 'game-timer';
timer.className = 'game-timer';
timer.setAttribute('role', 'timer');
timer.setAttribute('aria-live', 'off');
timer.textContent = 'Zeit: 00:00';
const moveCount = document.createElement('span');
moveCount.id = 'game-move-count';
moveCount.className = 'game-move-count';
moveCount.textContent = 'Züge: 0';
const hintCount = document.createElement('span');
hintCount.id = 'game-hint-count';
hintCount.className = 'game-hint-count';
hintCount.textContent = 'Hinweise: 0';
metrics.append(timer, moveCount, hintCount);

const gameActions = document.createElement('div');
gameActions.className = 'game-actions';
gameActions.setAttribute('role', 'group');
gameActions.setAttribute('aria-label', 'Spielaktionen');
const hintButton = document.createElement('button');
hintButton.type = 'button';
hintButton.className = 'game-button';
hintButton.textContent = 'Hinweis';
hintButton.disabled = true;
const undoButton = document.createElement('button');
undoButton.type = 'button';
undoButton.className = 'game-button';
undoButton.textContent = 'Zug zurücknehmen';
undoButton.disabled = true;
const resetButton = document.createElement('button');
resetButton.type = 'button';
resetButton.className = 'game-button';
resetButton.textContent = 'Zurücksetzen';
resetButton.disabled = true;
resetButton.setAttribute('aria-controls', 'reset-confirmation');
resetButton.setAttribute('aria-expanded', 'false');
gameActions.append(hintButton, undoButton, resetButton);
sessionControls.append(metrics, gameActions);

const resetConfirmation = document.createElement('div');
resetConfirmation.id = 'reset-confirmation';
resetConfirmation.className = 'reset-confirmation';
resetConfirmation.hidden = true;
resetConfirmation.setAttribute('role', 'group');
resetConfirmation.setAttribute('aria-label', 'Reset bestätigen');
const resetConfirmationText = document.createElement('p');
resetConfirmationText.id = 'reset-confirmation-text';
resetConfirmationText.setAttribute('role', 'alert');
resetConfirmationText.textContent =
  'Wirklich zurücksetzen? Eigene Einträge und Historie werden gelöscht; Zugzahl, Hinweise und Spielzeit werden auf null gesetzt.';
resetConfirmation.setAttribute('aria-describedby', resetConfirmationText.id);
const resetConfirmationActions = document.createElement('div');
resetConfirmationActions.className = 'game-actions';
const resetCancelButton = document.createElement('button');
resetCancelButton.type = 'button';
resetCancelButton.className = 'game-button';
resetCancelButton.textContent = 'Abbrechen';
const resetConfirmButton = document.createElement('button');
resetConfirmButton.type = 'button';
resetConfirmButton.className = 'game-button reset-confirm-button';
resetConfirmButton.textContent = 'Wirklich zurücksetzen';
resetConfirmationActions.append(resetCancelButton, resetConfirmButton);
resetConfirmation.append(resetConfirmationText, resetConfirmationActions);

const gridRegion = document.createElement('section');
gridRegion.className = 'grid-region';
gridRegion.setAttribute('aria-label', 'Binairo-Spielfeld');
gridRegion.setAttribute('aria-describedby', description.id);
const gameStatus = document.createElement('p');
gameStatus.id = 'game-status';
gameStatus.className = 'game-status';
const celebration = document.createElement('span');
celebration.className = 'celebration';
celebration.setAttribute('aria-hidden', 'true');
celebration.hidden = true;
celebration.textContent = '🎉';

main.append(
  header,
  modeControls,
  controls,
  dailyPanel,
  help,
  sessionControls,
  resetConfirmation,
  gridRegion,
  gameStatus,
  celebration,
);
app.replaceChildren(main);

const controllerControls = {
  timer,
  moveCount,
  hintCount,
  hintButton,
  celebration,
  undoButton,
  resetButton,
  resetConfirmation: {
    container: resetConfirmation,
    confirmButton: resetConfirmButton,
    cancelButton: resetCancelButton,
  },
};
const catalogLoader = createCatalogLoader();
const progressStore = new IndexedDbProgressStore();
const completedDailyDates = new Set<string>();
let activeController: { start: () => Promise<void>; destroy: () => void } | undefined;
type GameMode = 'free' | 'daily';

function showPersistenceError(error: unknown): void {
  const message = error instanceof Error ? error.message : 'Unbekannter Fehler.';
  status.dataset.kind = 'error';
  status.textContent = `Speicherfehler: ${message}`;
}

function activateMode(mode: GameMode): void {
  activeController?.destroy();
  activeController = undefined;
  const daily = mode === 'daily';
  modeSelect.value = mode;
  controls.hidden = daily;
  dailyPanel.hidden = !daily;
  delete status.dataset.kind;
  status.textContent = daily ? 'Binairo – Tagesrätsel' : 'Binairo – Freies Spiel';

  if (daily) {
    const dailyGame = createDailyGameController({
      container: gridRegion,
      status: gameStatus,
      controls: controllerControls,
      dateElement: dailyDate,
      formatElement: dailyFormat,
      completionElement: dailyCompletion,
      loader: catalogLoader,
      store: progressStore,
      completedDates: completedDailyDates,
      onPersistenceError: showPersistenceError,
    });
    activeController = dailyGame;
    void dailyGame.start();
  } else {
    const freeGame = createFreeGameController({
      formatSelect,
      difficultySelect,
      startButton,
      container: gridRegion,
      status: gameStatus,
      controls: controllerControls,
      loader: catalogLoader,
      store: progressStore,
      onPersistenceError: showPersistenceError,
    });
    activeController = freeGame;
    void freeGame.start(true);
  }
}

void installThemeToggle(
  themeButton,
  document.documentElement,
  window.matchMedia('(prefers-color-scheme: dark)'),
  { store: progressStore, onError: showPersistenceError },
);

modeSelect.addEventListener('change', () => {
  activateMode(modeSelect.value === 'daily' ? 'daily' : 'free');
});
activateMode('free');
