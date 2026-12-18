import { sound } from './sound.js';
import { createGameState, discardAndDraw, playPlayerCard, resolveRoundClash } from './state.js';

/**
 * Attach DOM click and keyboard listeners for card selection, lane targeting,
 * Harbour Swap, round resolution, and overlays.
 * @param {HTMLElement} root
 * @param {() => object} getState
 * @param {(nextState: object, flags?: object) => void} setState
 * @param {() => object} getUi
 */
export function bindInput(root, getState, setState, getUi) {
  function handlePlayCard(handIdx, laneIdx) {
    const state = getState();
    const res = playPlayerCard(state, handIdx, laneIdx);
    if (!res.ok) {
      sound.playSelect();
      setState(state);
      return;
    }
    if (res.newCombos && res.newCombos.length > 0) {
      sound.playCombo();
      setState(state, { scorePop: true });
    } else {
      sound.playCardSnap();
      setState(state);
    }
  }

  function handleEndRound() {
    const state = getState();
    const res = resolveRoundClash(state);
    if (!res.ok) return;
    if (res.ended) {
      if (res.playerWon) sound.playWin();
      else sound.playLoss();
      setState(state, { clashShake: true });
      return;
    }
    sound.playClash(res.totalPlayerDmgDealt - res.totalOppDmgDealt);
    setState(state, { clashShake: true, justDealt: true, scorePop: res.totalPlayerDmgDealt > 0 });
  }

  root.addEventListener('click', (ev) => {
    const state = getState();
    const ui = getUi();

    const actionEl = ev.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.getAttribute('data-action');
      if (action === 'start-duel') {
        sound.playDeal();
        const fresh = createGameState(state.seed + 1, 'playing');
        ui.showHelp = false;
        setState(fresh, { justDealt: true });
        return;
      }
      if (action === 'retry-duel') {
        sound.playDeal();
        const fresh = createGameState(state.seed + 7, 'playing');
        ui.showHelp = false;
        setState(fresh, { justDealt: true });
        return;
      }
      if (action === 'go-title') {
        ui.showHelp = false;
        setState(createGameState(state.seed, 'title'));
        return;
      }
      if (action === 'toggle-help') {
        ui.showHelp = !ui.showHelp;
        setState(state);
        return;
      }
      if (action === 'close-help') {
        ui.showHelp = false;
        setState(state);
        return;
      }
      if (action === 'close-help-backdrop' && ev.target === actionEl) {
        ui.showHelp = false;
        setState(state);
        return;
      }
      if (action === 'toggle-mute') {
        ui.muted = sound.toggleMute();
        setState(state);
        return;
      }
      if (action === 'swap-card') {
        const res = discardAndDraw(state, state.selectedCardIdx);
        if (res.ok) sound.playDeal();
        setState(state, { justDealt: res.ok });
        return;
      }
      if (action === 'end-round') {
        handleEndRound();
        return;
      }
    }

    const cardEl = ev.target.closest('[data-hand-index]');
    if (cardEl && state.phase === 'playing') {
      const idx = Number(cardEl.getAttribute('data-hand-index'));
      if (Number.isInteger(idx)) {
        state.selectedCardIdx = idx;
        sound.playSelect();
        setState(state);
      }
      return;
    }

    const laneEl = ev.target.closest('[data-lane-index]');
    if (laneEl && state.phase === 'playing') {
      const laneIdx = Number(laneEl.getAttribute('data-lane-index'));
      if (Number.isInteger(laneIdx)) {
        state.selectedLaneIdx = laneIdx;
        handlePlayCard(state.selectedCardIdx, laneIdx);
      }
    }
  });

  window.addEventListener('keydown', (ev) => {
    const state = getState();
    const ui = getUi();

    if (ev.key === '?' || ev.key === 'h' || ev.key === 'H') {
      ui.showHelp = !ui.showHelp;
      setState(state);
      return;
    }
    if (ev.key === 'Escape' && ui.showHelp) {
      ui.showHelp = false;
      setState(state);
      return;
    }
    if (state.phase !== 'playing' || ui.showHelp) return;

    if (ev.key >= '1' && ev.key <= '5') {
      const idx = Number(ev.key) - 1;
      if (idx < state.player.hand.length) {
        state.selectedCardIdx = idx;
        sound.playSelect();
        setState(state);
      }
      return;
    }
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      state.selectedLaneIdx = (state.selectedLaneIdx + 2) % 3;
      sound.playSelect();
      setState(state);
      return;
    }
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      state.selectedLaneIdx = (state.selectedLaneIdx + 1) % 3;
      sound.playSelect();
      setState(state);
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      handlePlayCard(state.selectedCardIdx, state.selectedLaneIdx);
      return;
    }
    if (ev.key === ' ') {
      ev.preventDefault();
      handleEndRound();
      return;
    }
    if (ev.key === 'd' || ev.key === 'D') {
      const res = discardAndDraw(state, state.selectedCardIdx);
      if (res.ok) sound.playDeal();
      setState(state, { justDealt: res.ok });
    }
  });
}
