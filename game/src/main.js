import { bindInput } from './input.js';
import { renderGame } from './render.js';
import { createShotState, parseShotQuery } from './shots.js';

const root = document.getElementById('app');
const { shot, seed } = parseShotQuery(window.location.search);

let currentState = createShotState(shot, seed);
const uiState = {
  showHelp: false,
  muted: false,
  clashShake: false,
  scorePop: false,
  justDealt: shot === null || shot === 'cover',
};

let resetTimer = null;

function update(nextState, flags = {}) {
  currentState = nextState;
  uiState.clashShake = Boolean(flags.clashShake);
  uiState.scorePop = Boolean(flags.scorePop);
  uiState.justDealt = Boolean(flags.justDealt);

  renderGame(root, currentState, uiState);

  if (resetTimer) clearTimeout(resetTimer);
  if (uiState.clashShake || uiState.scorePop || uiState.justDealt) {
    resetTimer = setTimeout(() => {
      uiState.clashShake = false;
      uiState.scorePop = false;
      uiState.justDealt = false;
    }, 450);
  }
}

bindInput(root, () => currentState, update, () => uiState);
renderGame(root, currentState, uiState);
