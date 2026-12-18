import { shuffle } from './random.js';

export const SUIT_KEYS = ['lantern', 'wave', 'gull', 'anchor'];

export const SUITS = {
  lantern: { key: 'lantern', name: 'Lantern', color: '#f5a623', shape: 'circle', hint: 'Amber Circle' },
  wave: { key: 'wave', name: 'Wave', color: '#2ec4b6', shape: 'crescent', hint: 'Teal Crescent' },
  gull: { key: 'gull', name: 'Gull', color: '#f1f5f9', shape: 'chevron', hint: 'White Chevron' },
  anchor: { key: 'anchor', name: 'Anchor', color: '#ff6b6b', shape: 'diamond', hint: 'Coral Diamond' },
};

const CARD_SPECS = [
  { value: 1, cost: 1 },
  { value: 2, cost: 1 },
  { value: 3, cost: 1 },
  { value: 4, cost: 2 },
  { value: 5, cost: 2 },
  { value: 6, cost: 3 },
  { value: 7, cost: 3 },
];

/**
 * Create a shuffled 28-card harbour deck. Higher tier values shift low cards up slightly
 * to model escalating rival keeper strength in later rounds.
 * @param {() => number} rng
 * @param {string} ownerPrefix
 * @param {number} [tier=0]
 * @returns {Array<{id: string, suit: string, value: number, cost: number}>}
 */
export function createDeck(rng, ownerPrefix, tier = 0) {
  const deck = [];
  let seq = 1;
  for (const suit of SUIT_KEYS) {
    for (const spec of CARD_SPECS) {
      const value = Math.min(7, spec.value + (tier > 0 && spec.value <= 2 ? 1 : 0));
      deck.push({
        id: `${ownerPrefix}-${suit}-${seq++}`,
        suit,
        value,
        cost: spec.cost,
      });
    }
  }
  return shuffle(rng, deck);
}

/**
 * Evaluate a single side's cards in a lane for base power, combos, and shield.
 * Combos:
 * 1) Same-suit chain: 2 matching suit = +2, 3 matching suit = +5.
 * 2) Rising sequence: 2 consecutive distinct values = +2, 3 consecutive = +5.
 * 3) Equal-value pair shield: 2+ cards of equal value = +1 power & +2 shield (+4 for trips).
 * @param {Array<{suit: string, value: number, cost: number}>} cards
 */
export function evaluateLane(cards) {
  if (!cards || cards.length === 0) {
    return { baseTotal: 0, comboBonus: 0, shield: 0, total: 0, combos: [], bestCombo: null };
  }

  let baseTotal = 0;
  const suitCounts = Object.create(null);
  const valueCounts = Object.create(null);
  const uniqueVals = new Set();

  for (const card of cards) {
    baseTotal += card.value;
    suitCounts[card.suit] = (suitCounts[card.suit] || 0) + 1;
    valueCounts[card.value] = (valueCounts[card.value] || 0) + 1;
    uniqueVals.add(card.value);
  }

  const combos = [];

  for (const suit of SUIT_KEYS) {
    const count = suitCounts[suit] || 0;
    if (count >= 2) {
      const bonus = count >= 3 ? 5 : 2;
      combos.push({
        type: 'chain',
        label: count >= 3 ? `TRIPLE CHAIN +${bonus}` : `TIDE CHAIN +${bonus}`,
        bonus,
        shield: 0,
      });
    }
  }

  const sortedVals = Array.from(uniqueVals).sort((a, b) => a - b);
  let maxRun = 1;
  let curRun = 1;
  for (let i = 1; i < sortedVals.length; i++) {
    if (sortedVals[i] === sortedVals[i - 1] + 1) {
      curRun += 1;
      if (curRun > maxRun) maxRun = curRun;
    } else {
      curRun = 1;
    }
  }
  if (maxRun >= 2) {
    const bonus = maxRun >= 3 ? 5 : 2;
    combos.push({
      type: 'sequence',
      label: maxRun >= 3 ? `RISING WAKE +${bonus}` : `SURGE RUN +${bonus}`,
      bonus,
      shield: 0,
    });
  }

  for (const valStr of Object.keys(valueCounts)) {
    const count = valueCounts[valStr];
    if (count >= 2) {
      const bonus = count >= 3 ? 2 : 1;
      const shield = count >= 3 ? 4 : 2;
      combos.push({
        type: 'shield',
        label: `PAIR SHIELD +${shield}`,
        bonus,
        shield,
      });
    }
  }

  let comboBonus = 0;
  let shield = 0;
  let bestCombo = null;
  for (const c of combos) {
    comboBonus += c.bonus;
    shield += c.shield;
    if (!bestCombo || c.bonus + c.shield > bestCombo.weight) {
      bestCombo = { label: c.label, weight: c.bonus + c.shield };
    }
  }

  return {
    baseTotal,
    comboBonus,
    shield,
    total: baseTotal + comboBonus,
    combos,
    bestCombo,
  };
}
