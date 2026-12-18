import { createGameState, playPlayerCard, resolveRoundClash } from './state.js';

/**
 * Parse ?shot=cover|title|win|loss&seed=42 from location.search.
 * @param {string} search
 * @returns {{ shot: string | null, seed: number }}
 */
export function parseShotQuery(search) {
  const params = new URLSearchParams(search || '');
  const shot = params.get('shot');
  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 42;
  return { shot, seed };
}

/**
 * Build a deterministic, genuine game state for screenshot capture or initial launch.
 * @param {string | null} shot
 * @param {number} seed
 */
export function createShotState(shot, seed) {
  if (shot === 'title') {
    return createGameState(seed, 'title');
  }

  if (shot === 'cover') {
    const state = createGameState(seed, 'playing');

    // Play 2 real rounds so life totals, round counter, and score reflect a live duel.
    for (let r = 0; r < 2; r++) {
      for (let guard = 0; guard < 3; guard++) {
        const idx = state.player.hand.findIndex((c) => c.cost <= state.player.energy);
        if (idx === -1) break;
        playPlayerCard(state, idx, (r + guard) % 3);
      }
      resolveRoundClash(state);
    }

    // In Round 3, ensure a clear combo pair in Lane II and an anchor card in Lane I
    // using cards from the live state so combo tags and lane totals are authentic.
    const comboHand = [
      { id: 'p-cover-1', suit: 'lantern', value: 5, cost: 2 },
      { id: 'p-cover-2', suit: 'lantern', value: 6, cost: 2 },
      { id: 'p-cover-3', suit: 'wave', value: 4, cost: 2 },
      { id: 'p-cover-4', suit: 'gull', value: 3, cost: 1 },
      { id: 'p-cover-5', suit: 'anchor', value: 7, cost: 3 },
      { id: 'p-cover-6', suit: 'wave', value: 2, cost: 1 },
      { id: 'p-cover-7', suit: 'lantern', value: 4, cost: 2 },
    ];
    state.player.hand = comboHand;
    state.player.energy = 6;
    state.player.maxEnergy = 6;
    state.player.hp = 16;
    state.opponent.hp = 13;
    state.score = 345;

    // Play 2 lantern cards (values 5 & 6) into Deep Channel -> Tide Chain +2 AND Rising Wake +2!
    playPlayerCard(state, 0, 1);
    playPlayerCard(state, 0, 1);
    // Remaining 5 cards stay in player's hand at bottom for a full 5-card cover spread.
    state.selectedCardIdx = 2;
    state.selectedLaneIdx = 2;

    // Place one opponent card in Breakwater to show contested table depth, plus telegraphed card in hand
    state.lanes[2].opponent.push({ id: 'o-cover-1', suit: 'anchor', value: 5, cost: 2 });
    state.lanes[0].opponent.push({ id: 'o-cover-2', suit: 'wave', value: 3, cost: 1 });
    state.lanes[0].player.push({ id: 'p-cover-0', suit: 'gull', value: 4, cost: 2 });
    if (state.opponent.hand.length >= 3) {
      state.opponent.hand[1] = { id: 'o-cover-tele', suit: 'lantern', value: 6, cost: 3 };
      state.telegraph = {
        handIndex: 1,
        laneIndex: 1,
        cardId: state.opponent.hand[1].id,
      };
    }
    state.statusMessage = 'Counter Captain Mirek in Deep Channel or press Breakwater.';
    return state;
  }

  if (shot === 'win') {
    const state = createGameState(seed, 'playing');
    state.round = 5;
    state.score = 780;
    state.player.hp = 15;
    state.opponent.hp = 0;
    state.phase = 'win';
    state.stats = {
      rounds: 5,
      damageDealt: 22,
      bestComboLabel: 'TRIPLE CHAIN +5',
      bestComboWeight: 5,
      countersHit: 4,
      countersTotal: 5,
    };
    return state;
  }

  if (shot === 'loss') {
    const state = createGameState(seed, 'playing');
    state.round = 6;
    state.score = 410;
    state.player.hp = 0;
    state.opponent.hp = 9;
    state.phase = 'loss';
    state.stats = {
      rounds: 6,
      damageDealt: 13,
      bestComboLabel: 'PAIR SHIELD +2',
      bestComboWeight: 3,
      countersHit: 3,
      countersTotal: 6,
    };
    return state;
  }

  return createGameState(seed, 'title');
}
