import { chooseSecondaryPlay, chooseTelegraphedPlay, MAX_LANE_CARDS } from './ai.js';
import { createDeck, evaluateLane } from './cards.js';
import { mulberry32, shuffle } from './random.js';

export const LANE_NAMES = ['West Pier', 'Deep Channel', 'Breakwater'];
export const STARTING_HP = 20;
export const HAND_SIZE = 5;
export const MAX_ROUNDS = 8;

/**
 * Draw cards into `keeper.hand` up to `HAND_SIZE`, reshuffling discard if needed.
 * @param {object} keeper
 * @param {() => number} rng
 * @param {number} tier
 */
export function refillHand(keeper, rng, tier = 0) {
  while (keeper.hand.length < HAND_SIZE) {
    if (keeper.deck.length === 0) {
      if (keeper.discard.length > 0) {
        keeper.deck = shuffle(rng, keeper.discard.splice(0, keeper.discard.length));
      } else {
        keeper.deck = createDeck(rng, keeper.id, tier);
      }
    }
    const nextCard = keeper.deck.pop();
    if (!nextCard) break;
    keeper.hand.push(nextCard);
  }
}

/**
 * Energy allowed for a given round number (3 in R1, escalating to 6).
 * @param {number} round
 * @returns {number}
 */
export function energyForRound(round) {
  return Math.min(6, 2 + round);
}

/**
 * Create a fresh, playable game state.
 * @param {number} [seed=42]
 * @param {string} [phase='playing']
 */
export function createGameState(seed = 42, phase = 'playing') {
  const rng = mulberry32(seed);
  const player = {
    id: 'p',
    name: 'Lantern Keeper',
    hp: STARTING_HP,
    maxHp: STARTING_HP,
    energy: energyForRound(1),
    maxEnergy: energyForRound(1),
    deck: createDeck(rng, 'p', 0),
    hand: [],
    discard: [],
  };
  const opponent = {
    id: 'o',
    name: 'Captain Mirek',
    hp: STARTING_HP,
    maxHp: STARTING_HP,
    energy: energyForRound(1),
    maxEnergy: energyForRound(1),
    deck: createDeck(rng, 'o', 0),
    hand: [],
    discard: [],
  };

  refillHand(player, rng, 0);
  refillHand(opponent, rng, 0);

  const state = {
    seed,
    rng,
    phase,
    round: 1,
    maxRounds: MAX_ROUNDS,
    score: 0,
    selectedCardIdx: 0,
    selectedLaneIdx: 0,
    swapsLeft: 1,
    dealTick: 1,
    player,
    opponent,
    lanes: LANE_NAMES.map((name, idx) => ({
      index: idx,
      name,
      player: [],
      opponent: [],
      floatingTags: [],
      clashDelta: 0,
    })),
    telegraph: null,
    lastPlayedCardId: null,
    statusMessage: 'Select a card (1-5) and place it in a tide lane.',
    stats: {
      rounds: 1,
      damageDealt: 0,
      bestComboLabel: 'None yet',
      bestComboWeight: 0,
      countersHit: 0,
      countersTotal: 0,
    },
  };

  state.telegraph = chooseTelegraphedPlay(state, rng);
  return state;
}

function recordBestCombo(state, evalResult) {
  if (evalResult.bestCombo && evalResult.bestCombo.weight > state.stats.bestComboWeight) {
    state.stats.bestComboWeight = evalResult.bestCombo.weight;
    state.stats.bestComboLabel = evalResult.bestCombo.label;
  }
}

/**
 * Play a card from the player's hand into a lane.
 * @param {object} state
 * @param {number} handIdx
 * @param {number} laneIdx
 * @returns {{ ok: boolean, reason?: string, newCombos?: Array<object>, card?: object }}
 */
export function playPlayerCard(state, handIdx, laneIdx) {
  if (state.phase !== 'playing') return { ok: false, reason: 'Duel is not active.' };
  if (handIdx < 0 || handIdx >= state.player.hand.length) {
    return { ok: false, reason: 'Choose a valid card from your hand.' };
  }
  if (laneIdx < 0 || laneIdx > 2) return { ok: false, reason: 'Choose a valid tide lane.' };

  const card = state.player.hand[handIdx];
  if (card.cost > state.player.energy) {
    state.statusMessage = `Need ${card.cost} energy pips (${state.player.energy} left). End round or swap.`;
    return { ok: false, reason: 'Not enough energy.' };
  }
  const lane = state.lanes[laneIdx];
  if (lane.player.length >= MAX_LANE_CARDS) {
    state.statusMessage = `${lane.name} already holds ${MAX_LANE_CARDS} cards.`;
    return { ok: false, reason: 'Lane is full.' };
  }

  const beforeEval = evaluateLane(lane.player);
  state.player.hand.splice(handIdx, 1);
  state.player.energy -= card.cost;
  lane.player.push(card);
  state.lastPlayedCardId = card.id;

  const afterEval = evaluateLane(lane.player);
  recordBestCombo(state, afterEval);

  const beforeLabels = new Set(beforeEval.combos.map((c) => c.label));
  const newCombos = afterEval.combos.filter((c) => !beforeLabels.has(c.label));
  if (newCombos.length > 0) {
    lane.floatingTags = afterEval.combos.map((c) => c.label);
    state.score += newCombos.reduce((acc, c) => acc + (c.bonus + c.shield) * 15, 0);
  }

  if (state.selectedCardIdx >= state.player.hand.length) {
    state.selectedCardIdx = Math.max(0, state.player.hand.length - 1);
  }
  state.statusMessage = `Placed ${card.value} into ${lane.name}.`;
  return { ok: true, newCombos, card };
}

/**
 * Discard one card from the player's hand and draw a replacement (once per round).
 * @param {object} state
 * @param {number} handIdx
 * @returns {{ ok: boolean, reason?: string }}
 */
export function discardAndDraw(state, handIdx) {
  if (state.phase !== 'playing') return { ok: false, reason: 'Duel is not active.' };
  if (state.swapsLeft <= 0) {
    state.statusMessage = 'Already used your Harbour Swap this round.';
    return { ok: false, reason: 'No swaps left.' };
  }
  if (handIdx < 0 || handIdx >= state.player.hand.length) {
    return { ok: false, reason: 'Select a card to swap.' };
  }

  const [removed] = state.player.hand.splice(handIdx, 1);
  state.player.discard.push(removed);
  state.swapsLeft -= 1;
  refillHand(state.player, state.rng, Math.floor((state.round - 1) / 3));
  state.dealTick += 1;
  state.statusMessage = `Swapped ${removed.value} for a fresh tide card.`;
  return { ok: true };
}

/**
 * Resolve the end of the round:
 * - Rival plays telegraphed card (and secondary card if energy allows)
 * - Compare all 3 lanes, deal difference damage (minus lane shield)
 * - Track counter accuracy, best combo, and score
 * - Clear played lane cards to discard, advance round, escalate energy & opponent tier
 * @param {object} state
 */
export function resolveRoundClash(state) {
  if (state.phase !== 'playing') return { ok: false, laneResults: [] };

  let oppEnergy = state.opponent.energy;
  const telegraphedLane = state.telegraph ? state.telegraph.laneIndex : -1;

  if (state.telegraph) {
    const idx = state.opponent.hand.findIndex((c) => c.id === state.telegraph.cardId);
    if (idx !== -1) {
      const card = state.opponent.hand[idx];
      const lane = state.lanes[state.telegraph.laneIndex];
      if (card.cost <= oppEnergy && lane.opponent.length < MAX_LANE_CARDS) {
        state.opponent.hand.splice(idx, 1);
        lane.opponent.push(card);
        oppEnergy -= card.cost;
      }
    }
  }

  // Escalating rival keeper: from round 2 onward, rival spends remaining energy on follow-up plays
  const maxFollowUps = state.round >= 3 ? 2 : state.round >= 2 ? 1 : 0;
  for (let p = 0; p < maxFollowUps && oppEnergy > 0; p++) {
    const nextPlay = chooseSecondaryPlay(state, oppEnergy, state.rng);
    if (!nextPlay) break;
    const [extraCard] = state.opponent.hand.splice(nextPlay.handIndex, 1);
    state.lanes[nextPlay.laneIndex].opponent.push(extraCard);
    oppEnergy -= extraCard.cost;
  }

  const laneResults = [];
  let totalPlayerDmgDealt = 0;
  let totalOppDmgDealt = 0;

  for (const lane of state.lanes) {
    const pEval = evaluateLane(lane.player);
    const oEval = evaluateLane(lane.opponent);
    recordBestCombo(state, pEval);

    let playerDeals = 0;
    let oppDeals = 0;
    if (pEval.total > oEval.total) {
      playerDeals = Math.max(0, pEval.total - oEval.total - oEval.shield);
    } else if (oEval.total > pEval.total) {
      oppDeals = Math.max(0, oEval.total - pEval.total - pEval.shield);
    }

    lane.clashDelta = playerDeals > 0 ? playerDeals : oppDeals > 0 ? -oppDeals : 0;
    if (pEval.combos.length > 0) {
      lane.floatingTags = pEval.combos.map((c) => c.label);
    }

    totalPlayerDmgDealt += playerDeals;
    totalOppDmgDealt += oppDeals;

    if (lane.index === telegraphedLane) {
      state.stats.countersTotal += 1;
      if (pEval.total >= oEval.total || oppDeals === 0) {
        state.stats.countersHit += 1;
        state.score += 30;
      }
    }

    laneResults.push({
      laneIndex: lane.index,
      laneName: lane.name,
      playerTotal: pEval.total,
      opponentTotal: oEval.total,
      playerDeals,
      oppDeals,
    });
  }

  state.opponent.hp = Math.max(0, state.opponent.hp - totalPlayerDmgDealt);
  state.player.hp = Math.max(0, state.player.hp - totalOppDmgDealt);
  state.stats.damageDealt += totalPlayerDmgDealt;
  state.score += totalPlayerDmgDealt * 25;

  if (state.opponent.hp <= 0 || state.player.hp <= 0 || state.round >= state.maxRounds) {
    const playerWon = state.opponent.hp <= 0
      ? true
      : state.player.hp <= 0
        ? false
        : state.player.hp >= state.opponent.hp;
    state.phase = playerWon ? 'win' : 'loss';
    if (playerWon) {
      state.score += state.player.hp * 20;
      state.statusMessage = 'Victory! Your lanterns outshine the harbour tide.';
    } else {
      state.statusMessage = 'Defeat! Your harbour lanterns dimmed beneath the tide.';
    }
    return { ok: true, laneResults, ended: true, playerWon, totalPlayerDmgDealt, totalOppDmgDealt };
  }

  // Clear played cards to discard and advance round
  for (const lane of state.lanes) {
    state.player.discard.push(...lane.player.splice(0, lane.player.length));
    state.opponent.discard.push(...lane.opponent.splice(0, lane.opponent.length));
    lane.floatingTags = [];
    lane.clashDelta = 0;
  }

  state.round += 1;
  state.stats.rounds = state.round;
  const nextEnergy = energyForRound(state.round);
  state.player.maxEnergy = nextEnergy;
  state.player.energy = nextEnergy;

  // Escalating rival energy & deck tier
  const oppTier = Math.floor((state.round - 1) / 2);
  const oppNextEnergy = Math.min(7, nextEnergy + (state.round >= 4 ? 1 : 0));
  state.opponent.maxEnergy = oppNextEnergy;
  state.opponent.energy = oppNextEnergy;
  state.swapsLeft = 1;
  state.dealTick += 1;

  refillHand(state.player, state.rng, 0);
  refillHand(state.opponent, state.rng, oppTier);

  state.selectedCardIdx = 0;
  state.telegraph = chooseTelegraphedPlay(state, state.rng);
  state.statusMessage = `Round ${state.round}: dealt ${totalPlayerDmgDealt}, took ${totalOppDmgDealt}.`;

  return { ok: true, laneResults, ended: false, totalPlayerDmgDealt, totalOppDmgDealt };
}

/**
 * Compute integer counter accuracy percentage (0-100).
 * @param {object} state
 * @returns {number}
 */
export function getCounterAccuracy(state) {
  if (state.stats.countersTotal === 0) return 100;
  return Math.round((state.stats.countersHit / state.stats.countersTotal) * 100);
}
