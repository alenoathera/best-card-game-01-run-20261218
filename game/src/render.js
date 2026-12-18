import { evaluateLane, SUIT_KEYS, SUITS } from './cards.js';
import { getCounterAccuracy } from './state.js';

/**
 * Render crisp inline SVG icon for each of the four suits:
 * - lantern: amber circle with inner flame
 * - wave: teal crescent
 * - gull: white twin-wing chevron
 * - anchor: coral diamond with crossbar
 * @param {string} suitKey
 * @param {number} [size=40]
 * @returns {string}
 */
export function suitSvg(suitKey, size = 40) {
  const s = SUITS[suitKey] || SUITS.lantern;
  if (suitKey === 'lantern') {
    return `<svg class="suit-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="${s.name}">
      <circle cx="24" cy="24" r="17" fill="${s.color}" fill-opacity="0.24" stroke="${s.color}" stroke-width="3.5"/>
      <circle cx="24" cy="24" r="10.5" fill="${s.color}"/>
      <circle cx="24" cy="22" r="4.2" fill="#fff7d6"/>
    </svg>`;
  }
  if (suitKey === 'wave') {
    return `<svg class="suit-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="${s.name}">
      <path d="M32 9C20 10 12 19 13 30c1 9 9 14 19 11-7-1-11-7-11-15 0-9 5-14 11-17z" fill="${s.color}" stroke="#9ff3ea" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="33" cy="20" r="3" fill="${s.color}" fill-opacity="0.75"/>
    </svg>`;
  }
  if (suitKey === 'gull') {
    return `<svg class="suit-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="${s.name}">
      <path d="M7 29L24 14L41 29L35 33L24 23L13 33Z" fill="${s.color}" stroke="#cbd5e1" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M15 37L24 29L33 37" fill="none" stroke="${s.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  return `<svg class="suit-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="${s.name}">
    <polygon points="24,6 40,24 24,42 8,24" fill="${s.color}" fill-opacity="0.24" stroke="${s.color}" stroke-width="3.2" stroke-linejoin="round"/>
    <polygon points="24,12 34,24 24,36 14,24" fill="${s.color}"/>
    <line x1="16" y1="24" x2="32" y2="24" stroke="#fff0f0" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`;
}

function renderCostPips(cost, size = 'md') {
  const pips = [];
  for (let i = 0; i < cost; i++) {
    pips.push(`<span class="cost-pip cost-pip--${size}" aria-hidden="true"></span>`);
  }
  return `<div class="card-pips" aria-label="Cost ${cost}">${pips.join('')}</div>`;
}

function renderCard(card, opts = {}) {
  const {
    compact = false,
    mini = false,
    selected = false,
    unaffordable = false,
    telegraphed = false,
    telegraphLane = -1,
    handIndex = -1,
    dealOrder = 0,
    isFresh = false,
  } = opts;

  const suit = SUITS[card.suit] || SUITS.lantern;
  const classes = [
    'card',
    `card--${card.suit}`,
    compact ? 'card--compact' : '',
    mini ? 'card--mini' : '',
    selected ? 'is-selected' : '',
    unaffordable ? 'is-unaffordable' : '',
    telegraphed ? 'is-telegraphed' : '',
    isFresh ? 'is-fresh' : '',
  ].filter(Boolean).join(' ');

  const iconSize = mini ? 24 : compact ? 32 : 46;
  const pipSize = mini ? 'xs' : compact ? 'sm' : 'md';
  const keyBadge = handIndex >= 0 && !mini && !compact
    ? `<span class="card-keycap">${handIndex + 1}</span>`
    : '';
  const telegraphTag = telegraphed
    ? `<span class="telegraph-badge">LANE ${['I', 'II', 'III'][telegraphLane] || '?'}</span>`
    : '';

  return `<button type="button"
    class="${classes}"
    style="--suit-color:${suit.color}; --deal-delay:${dealOrder * 45}ms"
    ${handIndex >= 0 ? `data-hand-index="${handIndex}"` : ''}
    aria-label="${suit.name} ${card.value}, cost ${card.cost}">
    ${keyBadge}
    ${telegraphTag}
    <div class="card-top">
      <span class="card-value">${card.value}</span>
      <span class="card-mini-pip">${suitSvg(card.suit, mini ? 14 : 18)}</span>
    </div>
    <div class="card-center">
      ${suitSvg(card.suit, iconSize)}
    </div>
    <div class="card-bottom">
      ${renderCostPips(card.cost, pipSize)}
    </div>
  </button>`;
}

function renderTitleScreen(state, showHowToPlay) {
  const legendItems = SUIT_KEYS.map((key) => {
    const s = SUITS[key];
    return `<div class="legend-chip" style="--suit-color:${s.color}">
      ${suitSvg(key, 32)}
      <div class="legend-meta">
        <strong>${s.name}</strong>
        <span>${s.hint}</span>
      </div>
    </div>`;
  }).join('');

  return `<section class="overlay-screen title-screen">
    <div class="harbour-glows" aria-hidden="true">
      <span class="glow-orb orb-1"></span>
      <span class="glow-orb orb-2"></span>
      <span class="glow-orb orb-3"></span>
    </div>
    <div class="title-panel">
      <div class="title-eyebrow">NIGHT HARBOUR TACTICAL DUEL</div>
      <h1 class="game-title">HARBOUR LANTERNS</h1>
      <p class="title-tagline">Two keepers. Three tide lanes. Read your rival's telegraphed lantern and out-combo the rising tide.</p>

      <div class="legend-grid">${legendItems}</div>

      <div class="combo-pills">
        <span class="combo-pill"><strong>Tide Chain:</strong> Same suit in a lane (+2 / +5)</span>
        <span class="combo-pill"><strong>Rising Wake:</strong> Consecutive values (+2 / +5)</span>
        <span class="combo-pill"><strong>Pair Shield:</strong> Matching values (+1 &amp; 2 Shield)</span>
      </div>

      <div class="title-actions">
        <button type="button" class="btn btn-primary" data-action="start-duel">Start Duel</button>
        <button type="button" class="btn btn-ghost" data-action="toggle-help">How to Play</button>
      </div>
    </div>
    ${showHowToPlay ? renderHelpModal() : ''}
  </section>`;
}

function renderHelpModal() {
  return `<div class="modal-backdrop" data-action="close-help-backdrop">
    <div class="modal-card" role="dialog" aria-label="How to Play">
      <h2>How to Play</h2>
      <ul class="help-list">
        <li><strong>Read the Telegraph:</strong> Captain Mirek's glowing card at the top shows which card and tide lane (I, II, III) he plans to strike next.</li>
        <li><strong>Play Cards:</strong> Click a card in your hand (or press <kbd>1</kbd>–<kbd>5</kbd>), then click a lane (or <kbd>←</kbd>/<kbd>→</kbd> + <kbd>Enter</kbd>). Cards spend energy pips.</li>
        <li><strong>Harbour Swap:</strong> Once per round you may discard &amp; redraw your selected card (<kbd>D</kbd> or Swap button).</li>
        <li><strong>Combos &amp; Clash:</strong> Press <kbd>Space</kbd> to end the round. Each lane's higher total deals the difference to the rival's life total (reduced by Pair Shields).</li>
      </ul>
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" data-action="close-help">Back to Table</button>
      </div>
    </div>
  </div>`;
}

function renderEndScreen(state) {
  const isWin = state.phase === 'win';
  const acc = getCounterAccuracy(state);
  const stars = isWin
    ? state.player.hp >= 14 ? 3 : state.player.hp >= 7 ? 2 : 1
    : 0;

  const lanternPositions = [6, 13, 20, 80, 87, 94];
  const lanterns = lanternPositions.map((lx, i) =>
    `<span class="sky-lantern ${isWin ? 'rising' : 'dimming'}" style="--lx:${lx}%; --ly:${12 + (i % 3) * 18}%; --ld:${i * 0.45}s"></span>`
  ).join('');

  const starMarkup = isWin
    ? `<div class="star-row" aria-label="${stars} of 3 stars">
        ${[1, 2, 3].map((n) => `<span class="star ${n <= stars ? 'lit' : ''}">★</span>`).join('')}
      </div>`
    : `<div class="loss-emblem">HARBOUR EXTINGUISHED</div>`;

  return `<section class="overlay-screen end-screen ${isWin ? 'end-win' : 'end-loss'}">
    <div class="lantern-sky" aria-hidden="true">${lanterns}</div>
    <div class="end-panel">
      <div class="title-eyebrow">${isWin ? 'HARBOUR SECURED' : 'TIDE OVERWHELMED'}</div>
      <h1 class="end-title">${isWin ? 'VICTORY AT HIGH TIDE' : 'LANTERNS DIMMED'}</h1>
      ${starMarkup}
      <div class="stats-grid">
        <div class="stat-box"><span>Rounds</span><strong>${state.stats.rounds}</strong></div>
        <div class="stat-box"><span>Damage Dealt</span><strong>${state.stats.damageDealt}</strong></div>
        <div class="stat-box"><span>Best Combo</span><strong>${state.stats.bestComboLabel}</strong></div>
        <div class="stat-box"><span>Counter Accuracy</span><strong>${acc}%</strong></div>
        <div class="stat-box stat-wide"><span>Final Score</span><strong>${state.score}</strong></div>
      </div>
      <div class="title-actions">
        <button type="button" class="btn btn-primary" data-action="retry-duel">${isWin ? 'Play Again' : 'Retry Duel'}</button>
        <button type="button" class="btn btn-ghost" data-action="go-title">Title Screen</button>
      </div>
    </div>
  </section>`;
}

/**
 * Render the active duel table or overlay screen into `root`.
 * @param {HTMLElement} root
 * @param {object} state
 * @param {object} uiState
 */
export function renderGame(root, state, uiState = {}) {
  if (state.phase === 'title') {
    root.innerHTML = renderTitleScreen(state, Boolean(uiState.showHelp));
    return;
  }
  if (state.phase === 'win' || state.phase === 'loss') {
    root.innerHTML = renderEndScreen(state);
    return;
  }

  const oppHandHtml = state.opponent.hand.map((card, idx) => {
    const isTelegraphed = Boolean(state.telegraph && state.telegraph.cardId === card.id);
    return renderCard(card, {
      mini: true,
      telegraphed: isTelegraphed,
      telegraphLane: isTelegraphed ? state.telegraph.laneIndex : -1,
      dealOrder: idx,
    });
  }).join('');

  const energyPips = Array.from({ length: state.player.maxEnergy }, (_, i) =>
    `<span class="energy-pip ${i < state.player.energy ? 'filled' : 'empty'}"></span>`
  ).join('');

  const lanesHtml = state.lanes.map((lane) => {
    const pEval = evaluateLane(lane.player);
    const oEval = evaluateLane(lane.opponent);
    const isTarget = Boolean(state.telegraph && state.telegraph.laneIndex === lane.index);
    const isFocused = state.selectedLaneIdx === lane.index;

    const oppCards = lane.opponent.map((c) => renderCard(c, { compact: true })).join('');
    const playerCards = lane.player.map((c) =>
      renderCard(c, { compact: true, isFresh: state.lastPlayedCardId === c.id })
    ).join('');

    const tags = lane.floatingTags.map((tag) =>
      `<span class="floating-combo-tag">${tag}</span>`
    ).join('');

    const leadClass = pEval.total > oEval.total ? 'lead-player' : oEval.total > pEval.total ? 'lead-opp' : 'lead-even';

    return `<div class="lane ${isFocused ? 'is-focused' : ''} ${isTarget ? 'is-telegraphed-lane' : ''} ${uiState.clashShake ? 'is-shaking' : ''}"
        data-lane-index="${lane.index}">
      <div class="lane-header">
        <span class="lane-roman">${['I', 'II', 'III'][lane.index]}</span>
        <span class="lane-name">${lane.name}</span>
        ${isTarget ? '<span class="lane-alert">INCOMING</span>' : '<span class="lane-slot-hint">Click / Enter</span>'}
      </div>

      <div class="lane-side lane-side--opp">
        ${oppCards || '<span class="empty-slot">Rival side</span>'}
      </div>

      <div class="lane-clash-bar ${leadClass}">
        <span class="lane-score opp-score" title="Rival lane total">${oEval.total}${oEval.shield ? ` 🛡${oEval.shield}` : ''}</span>
        <span class="vs-divider">VS</span>
        <span class="lane-score player-score" title="Your lane total">${pEval.total}${pEval.shield ? ` 🛡${pEval.shield}` : ''}</span>
      </div>

      ${tags ? `<div class="floating-tags">${tags}</div>` : ''}

      <div class="lane-side lane-side--player">
        ${playerCards || '<span class="empty-slot">Deploy here</span>'}
      </div>
    </div>`;
  }).join('');

  const playerHandHtml = state.player.hand.map((card, idx) =>
    renderCard(card, {
      selected: state.selectedCardIdx === idx,
      unaffordable: card.cost > state.player.energy,
      handIndex: idx,
      dealOrder: idx,
      isFresh: Boolean(uiState.justDealt),
    })
  ).join('');

  root.innerHTML = `<div class="harbour-table ${uiState.clashShake ? 'table-shake' : ''}">
    <header class="top-hud">
      <div class="keeper-box keeper-player">
        <div class="life-badge player-life">
          <span class="life-label">YOUR LIFE</span>
          <strong class="life-value">${state.player.hp}</strong>
        </div>
        <div class="hud-meta">
          <div class="meta-row">
            <span class="pill">ROUND ${state.round}/${state.maxRounds}</span>
            <span class="pill pill-score ${uiState.scorePop ? 'score-pop' : ''}">SCORE ${state.score}</span>
          </div>
          <div class="energy-bar" title="Energy Pips">
            <span class="energy-label">ENERGY ${state.player.energy}/${state.player.maxEnergy}</span>
            <div class="energy-pips">${energyPips}</div>
          </div>
        </div>
      </div>

      <div class="opponent-hand-rack">
        <div class="rack-label">RIVAL HAND — TELEGRAPHED CARD GLOWING</div>
        <div class="opp-hand-cards">${oppHandHtml}</div>
      </div>

      <div class="keeper-box keeper-opp">
        <div class="hud-controls">
          <button type="button" class="btn-icon" data-action="toggle-mute" title="Toggle Sound">${uiState.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="btn-icon" data-action="toggle-help" title="How to Play (?)">?</button>
        </div>
        <div class="life-badge opp-life">
          <span class="life-label">MIREK</span>
          <strong class="life-value">${state.opponent.hp}</strong>
        </div>
      </div>
    </header>

    <main class="tide-lanes">${lanesHtml}</main>

    <footer class="bottom-dock">
      <div class="player-hand">${playerHandHtml}</div>
      <div class="action-panel">
        <div class="status-note">${state.statusMessage}</div>
        <div class="action-buttons">
          <button type="button" class="btn btn-ghost" data-action="swap-card" ${state.swapsLeft <= 0 ? 'disabled' : ''}>
            Swap Card <kbd>D</kbd> (${state.swapsLeft})
          </button>
          <button type="button" class="btn btn-primary btn-end-round" data-action="end-round">
            End Round <kbd>Space</kbd>
          </button>
        </div>
      </div>
    </footer>
    ${uiState.showHelp ? renderHelpModal() : ''}
  </div>`;
}
