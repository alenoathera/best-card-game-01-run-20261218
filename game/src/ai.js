import { evaluateLane } from './cards.js';

export const MAX_LANE_CARDS = 3;

/**
 * Score how valuable placing `card` into `laneIdx` is for the opponent.
 * Evaluates combo synergy, contesting player lanes, and raw power.
 */
function scoreOpponentPlay(state, card, laneIdx) {
  const oppLane = state.lanes[laneIdx].opponent;
  if (oppLane.length >= MAX_LANE_CARDS) return -999;

  const before = evaluateLane(oppLane);
  const after = evaluateLane([...oppLane, card]);
  const comboGain = (after.comboBonus - before.comboBonus) + (after.shield - before.shield);

  const playerTotal = evaluateLane(state.lanes[laneIdx].player).total;
  const gap = playerTotal - before.total;
  const contestScore = gap >= 0 && after.total > playerTotal ? 4.5 : gap > 0 ? 2 : 0.75;

  return card.value * 1.2 + comboGain * 1.7 + contestScore;
}

/**
 * Pick the opponent's telegraphed primary card & target lane for the current round.
 * Returns { handIndex, laneIndex } or null if no legal play fits energy/lanes.
 * @param {object} state
 * @param {() => number} rng
 */
export function chooseTelegraphedPlay(state, rng) {
  let best = null;
  let bestScore = -Infinity;

  for (let h = 0; h < state.opponent.hand.length; h++) {
    const card = state.opponent.hand[h];
    if (card.cost > state.opponent.energy) continue;

    for (let l = 0; l < 3; l++) {
      if (state.lanes[l].opponent.length >= MAX_LANE_CARDS) continue;
      const jitter = rng() * 0.35;
      const score = scoreOpponentPlay(state, card, l) + jitter;
      if (score > bestScore) {
        bestScore = score;
        best = { handIndex: h, laneIndex: l, cardId: card.id };
      }
    }
  }

  return best;
}

/**
 * Choose an optional follow-up play for the opponent during clash resolution
 * as round energy escalates.
 * @param {object} state
 * @param {number} remainingEnergy
 * @param {() => number} rng
 */
export function chooseSecondaryPlay(state, remainingEnergy, rng) {
  let best = null;
  let bestScore = -Infinity;

  for (let h = 0; h < state.opponent.hand.length; h++) {
    const card = state.opponent.hand[h];
    if (card.cost > remainingEnergy) continue;

    for (let l = 0; l < 3; l++) {
      if (state.lanes[l].opponent.length >= MAX_LANE_CARDS) continue;
      const score = scoreOpponentPlay(state, card, l) + rng() * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = { handIndex: h, laneIndex: l };
      }
    }
  }

  return best;
}
