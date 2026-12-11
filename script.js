/* =========================================================
   Avengers: Number Sorting Challenge — game script
   Sections:
     1. Config
     2. Pure game logic (no DOM)          -> GameLogic
     3. DOM references + UI rendering
     4. Game state + flow (start / round / end / restart)
     5. Timer
     6. Tap two cards to swap (pointer events: mouse, touch, pen)
     7. Keyboard
     8. Background particles
     9. Opening logo, sign-in windows, wormhole warp, finale
    10. Init
   ========================================================= */
(function () {
  'use strict';

  // Language (Thai default, English): see i18n.js. `t` returns a string, `say` also remembers the element for a language switch.
  const I18N = (typeof window !== 'undefined' && window.I18N) || (typeof require === 'function' ? require('./i18n.js') : null);
  const t = (key, vars) => (I18N ? I18N.t(key, vars) : key);
  const say = (el, key, vars) => { if (I18N) I18N.text(el, key, vars); else el.textContent = key; };

  /* ---------- 1. Config ---------- */
  const CONFIG = {
    CARD_COUNT: 6,
    MIN_NUMBER: 1,
    MAX_NUMBER: 100,
    DURATIONS: [60],          // one mission length: 1 minute
    DEFAULT_DURATION: 60,
    MAX_PLAYERS: 6,
    INTRO_HOLD_MS: 3000,      // how long the opening logo stays before the sign-in window pops up
    FINALE_MS: 3600,          // how long the closing artwork plays before the mission report appears
    TICK_MS: 100,
    WARNING_SECONDS: 10,
    NEXT_ROUND_DELAY_MS: 650,
    COINS_PER_PUZZLE: 100,
    SWAP_MS: 200,             // how long two swapped cards take to glide into place
    LOG_REFRESH_MS: 30000     // how often the moderator log's "12 min ago" times refresh
  };

  // Accent themes for the cards (assigned by deal position, never by value,
  // so colour gives no hint about the correct order).
  const CARD_THEMES = [
    { cls: 'card--reactor', code: 'card.seal' },
    { cls: 'card--shield', code: 'card.ward' },
    { cls: 'card--storm', code: 'card.rune' },
    { cls: 'card--gamma', code: 'card.crest' },
    { cls: 'card--mystic', code: 'card.sigil' },
    { cls: 'card--shadow', code: 'card.mark' }
  ];

  /* ---------- 2. Pure game logic ---------- */
  const GameLogic = {
    /** Fisher–Yates shuffle, returns a new array. */
    shuffle(values, rng = Math.random) {
      const result = values.slice();
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    },

    /** `count` unique integers in [min, max], in a random order that is never already sorted. */
    generateRoundNumbers(count = CONFIG.CARD_COUNT, min = CONFIG.MIN_NUMBER, max = CONFIG.MAX_NUMBER, rng = Math.random) {
      if (max - min + 1 < count) throw new RangeError('Range too small for unique numbers');
      const unique = new Set();
      while (unique.size < count) {
        unique.add(min + Math.floor(rng() * (max - min + 1)));
      }
      let numbers = GameLogic.shuffle([...unique], rng);
      let guard = 0;
      while (GameLogic.isAscending(numbers) && guard++ < 50) {
        numbers = GameLogic.shuffle(numbers, rng);
      }
      if (GameLogic.isAscending(numbers)) numbers.reverse(); // deterministic fallback
      return numbers;
    },

    isAscending(values) {
      for (let i = 1; i < values.length; i++) {
        if (values[i - 1] >= values[i]) return false;
      }
      return true;
    },

    /** Which positions already hold the value that belongs there when sorted. */
    inPlaceFlags(values) {
      const sorted = values.slice().sort((a, b) => a - b);
      return values.map((v, i) => v === sorted[i]);
    },

    coinsFor(solvedPuzzles) {
      return solvedPuzzles * CONFIG.COINS_PER_PUZZLE;
    },

    formatCoins(coins) {
      return coins.toLocaleString('en-US'); // same digits in both languages
    },

    formatNumber(n) {
      return String(n).padStart(3, '0');
    },

    formatClock(totalSeconds) {
      const s = Math.max(0, Math.ceil(totalSeconds));
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    },

    formatDuration(seconds) {
      return seconds >= 120 ? t('fmt.minutes', { n: seconds / 60 }) : t('fmt.seconds', { n: seconds });
    },

    /** "1 min", "90s" */
    shortDuration(seconds) {
      return seconds % 60 === 0 ? t('fmt.shortMin', { n: seconds / 60 }) : t('fmt.shortSec', { n: seconds });
    },

    /** "just now", "12 min ago", "2 h 5 min ago", "3 days ago" */
    formatAgo(elapsedMs) {
      const minutes = Math.floor(Math.max(0, elapsedMs) / 60000);
      if (minutes < 1) return t('ago.now');
      if (minutes < 60) return t('ago.min', { m: minutes });
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return minutes % 60 ? t('ago.hm', { h: hours, m: minutes % 60 }) : t('ago.h', { h: hours });
      const days = Math.floor(hours / 24);
      return t(days === 1 ? 'ago.day' : 'ago.days', { d: days });
    },

    /** Up to `max` cleaned, non-empty player names, in the order typed. */
    cleanPlayers(names, max = CONFIG.MAX_PLAYERS, clean = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 12)) {
      return names.map(clean).filter(Boolean).slice(0, max);
    },

    /** e.g. "60-second board", "2-minute board" */
    boardName(seconds) {
      return seconds >= 120 && seconds % 60 === 0 ? t('fmt.boardMin', { n: seconds / 60 }) : t('fmt.boardSec', { n: seconds });
    },

    roundsPerMinute(rounds, durationSeconds) {
      return durationSeconds > 0 ? rounds / (durationSeconds / 60) : 0;
    },

    /** Performance verdict for the results screen. */
    verdict(rounds, durationSeconds) {
      const pace = GameLogic.roundsPerMinute(rounds, durationSeconds);
      if (rounds > 0 && pace >= 5) {
        return { tier: 'legend', key: 'legend' };
      }
      if (rounds > 0 && pace >= 2) {
        return { tier: 'victory', key: 'victory' };
      }
      if (rounds > 0) {
        return { tier: 'failed', key: 'failed' };
      }
      return { tier: 'failed', key: 'zero' }; // texts: verdict.<key>.eyebrow / .title / .message in i18n.js
    }
  };

  // Allow the logic to be unit-tested in Node without a browser.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GameLogic, CONFIG };
  }
  if (typeof document === 'undefined') return;

  /* ---------- 3. DOM references + UI rendering ---------- */
  const $ = (id) => document.getElementById(id);
  const ui = {
    startScreen: $('startScreen'),
    gameScreen: $('gameScreen'),
    quitBtn: $('quitBtn'),
    coinsValue: $('coinsValue'),
    coinPop: $('coinPop'),
    resultCoins: $('resultCoins'),
    bestScoreLabel: $('bestScoreLabel'),
    startBtn: $('startBtn'),
    app: document.querySelector('.app'),
    intro: $('intro'),
    teamStep: $('teamStep'),
    playersStep: $('playersStep'),
    teamNextBtn: $('teamNextBtn'),
    playersBackBtn: $('playersBackBtn'),
    teamLabel: $('teamLabel'),
    playerInputs: Array.from(document.querySelectorAll('#playerSlots input')),
    playersHint: $('playersHint'),
    playersLabel: $('playersLabel'),
    resultTeam: $('resultTeam'),
    warp: $('warp'),
    warpCanvas: $('warpCanvas'),
    finale: $('finale'),
    finaleEmbers: $('finaleEmbers'),
    restartBtn: $('restartBtn'),
    dashboard: $('dashboard'),
    timerStat: $('timerStat'),
    timerValue: $('timerValue'),
    completedValue: $('completedValue'),
    roundValue: $('roundValue'),
    lockPips: Array.from($('lockPips').children),
    timeProgress: $('timeProgress'),
    timeProgressFill: $('timeProgressFill'),
    status: $('statusMsg'),
    board: $('board'),
    lightning: $('lightning'),
    overlay: $('resultsOverlay'),
    resultsPanel: document.querySelector('.results'),
    resultsEyebrow: $('resultsEyebrow'),
    resultsTitle: $('resultsTitle'),
    resultsMessage: $('resultsMessage'),
    resultRounds: $('resultRounds'),
    resultDuration: $('resultDuration'),
    resultPace: $('resultPace'),
    resultBest: $('resultBest'),
    teamName: $('teamName'),
    teamNameHint: $('teamNameHint'),
    playerLabel: $('playerLabel'),
    clearPassword: $('clearPassword'),
    clearError: $('clearError'),
    resultsBoard: $('resultsBoard'),
    resultsRank: $('resultsRank'),
    resultsBoardList: $('resultsBoardList'),
    resultsBoardTitle: $('resultsBoardTitle'),
    resultsBoardBtn: $('resultsBoardBtn'),
    openBoardBtn: $('openBoardBtn'),
    leaderboardScreen: $('leaderboardScreen'),
    boardBackBtn: $('boardBackBtn'),
    liveBadge: $('liveBadge'),
    leaderboardNote: $('leaderboardNote'),
    clearQuestion: $('clearQuestion'),
    boardTabs: $('boardTabs'),
    leaderboardList: $('leaderboardList'),
    leaderboardEmpty: $('leaderboardEmpty'),
    clearArea: $('clearArea'),
    clearBoardBtn: $('clearBoardBtn'),
    clearConfirm: $('clearConfirm'),
    clearYesBtn: $('clearYesBtn'),
    clearNoBtn: $('clearNoBtn'),
    playAgainBtn: $('playAgainBtn'),
    changeSettingsBtn: $('changeSettingsBtn'),
    // moderator log: the unlock box on the leaderboard, then its own screen
    modOpenBtn: $('modOpenBtn'),
    modUnlock: $('modUnlock'),
    modPassword: $('modPassword'),
    modUnlockNoBtn: $('modUnlockNoBtn'),
    modUnlockError: $('modUnlockError'),
    moderatorScreen: $('moderatorScreen'),
    modBackBtn: $('modBackBtn'),
    modLiveBadge: $('modLiveBadge'),
    modNote: $('modNote'),
    modCount: $('modCount'),
    modList: $('modList'),
    modEmpty: $('modEmpty'),
    modClearArea: $('modClearArea'),
    modClearBtn: $('modClearBtn'),
    modClearConfirm: $('modClearConfirm'),
    modClearQuestion: $('modClearQuestion'),
    modClearPassword: $('modClearPassword'),
    modClearNoBtn: $('modClearNoBtn'),
    modClearError: $('modClearError')
  };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const UI = {
    /** `key` + `vars` from i18n.js, so the line follows a language switch. */
    setStatus(key, vars = null, tone = '') {
      say(ui.status, key, vars);
      ui.status.classList.toggle('is-good', tone === 'good');
      ui.status.classList.toggle('is-bad', tone === 'bad');
    },

    /** "Record to beat" line in the players window. */
    renderBest() {
      const best = Records.getBest(CONFIG.DEFAULT_DURATION);
      if (best) say(ui.bestScoreLabel, 'best.label', { coins: GameLogic.formatCoins(best.coins), name: best.name });
      else ui.bestScoreLabel.textContent = '';
    },

    renderTimer(remainingSeconds, durationSeconds) {
      ui.timerValue.textContent = GameLogic.formatClock(remainingSeconds);
      const fraction = durationSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / durationSeconds)) : 0;
      ui.timeProgressFill.style.transform = `scaleX(${fraction})`;
      ui.timeProgress.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
      const warning = state.phase !== 'idle' && remainingSeconds <= CONFIG.WARNING_SECONDS && remainingSeconds > 0;
      ui.timerStat.classList.toggle('is-warning', warning);
    },

    /** Shows one view of the single page ('start' | 'game' | 'leaderboard' | 'moderator'); nothing is reloaded. */
    showScreen(name) {
      state.screen = name;
      ui.startScreen.hidden = name !== 'start';
      ui.gameScreen.hidden = name !== 'game';
      ui.leaderboardScreen.hidden = name !== 'leaderboard';
      ui.moderatorScreen.hidden = name !== 'moderator';
      if (name !== 'moderator') ModeratorView.stopClock();
      // The moderator log keeps #leaderboard, so a reload lands on the board, never on the log.
      setHash(name === 'leaderboard' || name === 'moderator' ? 'leaderboard' : '');
      window.scrollTo({ top: 0, behavior: 'auto' });
    },

    renderScore() {
      ui.completedValue.textContent = String(state.completedRounds);
      ui.coinsValue.textContent = GameLogic.formatCoins(GameLogic.coinsFor(state.completedRounds));
      ui.roundValue.textContent = state.currentRound > 0 ? String(state.currentRound) : '–';
    },

    bumpScore() {
      [ui.coinsValue, ui.coinPop].forEach((el) => el.classList.remove('bump', 'is-active'));
      void ui.coinsValue.offsetWidth; // restart the CSS animations
      ui.coinsValue.classList.add('bump');
      ui.coinPop.textContent = `+${CONFIG.COINS_PER_PUZZLE}`;
      ui.coinPop.classList.add('is-active');
    },

    renderLockPips(flags) {
      ui.lockPips.forEach((pip, i) => pip.classList.toggle('on', Boolean(flags && flags[i])));
    },

    createCard(value, index) {
      const theme = CARD_THEMES[index % CARD_THEMES.length];
      const card = document.createElement('div');
      card.className = `card ${theme.cls}`;
      card.dataset.value = String(value);
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-roledescription', t('card.role'));
      card.setAttribute('aria-pressed', 'false');
      card.setAttribute('aria-label', t('card.aria', { n: GameLogic.formatNumber(value) }));
      card.style.setProperty('--i', String(index));
      card.innerHTML = `<span class="card__value">${GameLogic.formatNumber(value)}</span><span class="card__code" data-i18n="${theme.code}">${t(theme.code)}</span>`;
      return card;
    },

    renderBoard(numbers) {
      ui.board.classList.remove('is-solved', 'is-wrong');
      ui.board.replaceChildren(...numbers.map((n, i) => UI.createCard(n, i)));
    },

    renderIdleBoard() {
      ui.board.classList.remove('is-solved', 'is-wrong');
      const cards = CARD_THEMES.map((theme, i) => {
        const card = document.createElement('div');
        card.className = `card card--idle ${theme.cls}`;
        card.innerHTML = `<span class="card__value">???</span><span class="card__code" data-i18n="${theme.code}">${t(theme.code)}</span>`;
        card.style.setProperty('--i', String(i));
        return card;
      });
      ui.board.replaceChildren(...cards);
      UI.renderLockPips(null);
    },

    /** Marks cards that already sit in their final position (green dot + dashboard pips). */
    renderPlacement() {
      const cards = Board.cards();
      const flags = GameLogic.inPlaceFlags(cards.map((c) => Number(c.dataset.value)));
      cards.forEach((card, i) => card.classList.toggle('is-in-place', flags[i]));
      UI.renderLockPips(flags);
      return flags;
    },

    setBoardLocked(locked) {
      ui.board.classList.toggle('is-locked', locked);
      ui.board.querySelectorAll('.card').forEach((c) => { c.tabIndex = locked ? -1 : 0; });
    },

    renderControls() {
      ui.startBtn.disabled = isBusy();
    },

    playSuccessEffect() {
      ui.board.classList.add('is-solved');
      if (prefersReducedMotion) return;
      ui.lightning.classList.remove('is-active');
      void ui.lightning.offsetWidth;
      ui.lightning.classList.add('is-active');
    },

    playWrongEffect() {
      if (prefersReducedMotion) return;
      ui.board.classList.remove('is-wrong');
      void ui.board.offsetWidth;
      ui.board.classList.add('is-wrong');
    },

    showResults(rounds, duration) {
      const verdict = GameLogic.verdict(rounds, duration);
      const coins = GameLogic.coinsFor(rounds);
      ui.resultsPanel.classList.remove('is-legend', 'is-victory', 'is-failed');
      ui.resultsPanel.classList.add(`is-${verdict.tier}`);
      say(ui.resultsEyebrow, `verdict.${verdict.key}.eyebrow`);
      say(ui.resultsTitle, `verdict.${verdict.key}.title`);
      say(ui.resultsMessage, `verdict.${verdict.key}.message`);
      ui.resultCoins.textContent = GameLogic.formatCoins(coins);
      ui.resultRounds.textContent = String(rounds);
      if (duration % 60 === 0) say(ui.resultDuration, 'fmt.shortMin', { n: duration / 60 });
      else say(ui.resultDuration, 'fmt.shortSec', { n: duration });
      if (state.players.length) say(ui.resultTeam, 'results.team', { team: state.teamName, players: state.players.join(', ') });
      else say(ui.resultTeam, 'results.teamOnly', { team: state.teamName });
      say(ui.resultPace, 'results.paceValue', { n: GameLogic.roundsPerMinute(rounds, duration).toFixed(1) });
      if (coins > 0) say(ui.resultBest, 'results.saving', { coins: GameLogic.formatCoins(coins), team: state.teamName });
      else say(ui.resultBest, 'results.noScore');
      ui.resultsRank.textContent = '';
      ui.resultsBoardList.replaceChildren();
      ui.overlay.hidden = false;
      ui.overlay.scrollTop = 0;
      LeaderboardView.renderResults();
      Finale.start(); // the closing artwork plays first, then the report appears in front of it
    },

    hideResults() {
      ui.overlay.hidden = true;
      Finale.stop();
    }
  };

  /* ---------- Leaderboard view ----------
     Records are stored by leaderboard.js (window.Leaderboard), which calls
     back on every change so the board updates in real time. If that file
     is missing, the game still runs and the leaderboard simply stays empty. */
  const Records = window.Leaderboard || {
    MAX_NAME_LENGTH: 12,
    ready: Promise.resolve(),
    mode: () => 'local',
    subscribe: () => () => {},
    submit: () => Promise.reject(new Error('leaderboard.js is not loaded')),
    isNameTaken: () => false,
    nameKey: (t) => String(t || '').trim().toLowerCase(),
    getAll: () => [],
    getTop: () => [],
    getBest: () => null,
    rankFor: () => 1,
    count: () => 0,
    clear: () => Promise.resolve(),
    sanitizeName: (t) => String(t || '').trim().slice(0, 12),
    getLastName: () => '',
    setLastName: () => {}
  };
  if (!Records.plays) {
    Records.plays = { watch: () => Promise.resolve(), add: () => Promise.resolve(null), clear: () => Promise.resolve(),
      getAll: () => [], count: () => 0, subscribe: () => () => {}, mode: () => 'local' };
  }

  /** Keeps `#leaderboard` in the address bar while the board is showing (no reload). */
  function setHash(name) {
    try {
      if (name) {
        if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
      } else if (location.hash) {
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (e) { /* address bar not available, e.g. sandboxed frames */ }
  }

  const LeaderboardView = {
    activeDuration: CONFIG.DEFAULT_DURATION,
    knownIds: new Set(),
    MOVE_MS: 650,

    durationLabel(d) {
      return d >= 120 ? '2 min' : `${d}s`;
    },

    formatDate(timestamp) {
      try { return new Date(timestamp).toLocaleDateString(I18N ? I18N.locale : undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; }
    },

    /** Builds an empty row. Text is always set with textContent, so nicknames can never inject HTML. */
    createRow(entry) {
      const span = (cls) => {
        const el = document.createElement('span');
        el.className = cls;
        return el;
      };
      const row = document.createElement('li');
      row.className = 'lb-row';
      row.dataset.id = entry.id;
      const coins = span('lb-coins');
      coins.append(span('coin'), span('lb-coins__value'));
      const name = span('lb-name');
      name.append(span('lb-team'), span('lb-players')); // team name with its players beside it
      row.append(span('lb-rank'), name, span('lb-meta'), coins);
      return row;
    },

    fillRow(row, entry, rank) {
      row.dataset.rank = String(rank);
      row.classList.toggle('is-you', isCurrentPlayer(entry));
      row.querySelector('.lb-rank').textContent = String(rank);
      row.querySelector('.lb-team').textContent = entry.name;
      const players = Array.isArray(entry.players) ? entry.players.join(' · ') : '';
      const playersEl = row.querySelector('.lb-players');
      playersEl.textContent = players;
      playersEl.title = players;
      const puzzles = t(entry.puzzles === 1 ? 'lb.puzzle' : 'lb.puzzles', { n: entry.puzzles });
      row.querySelector('.lb-meta').textContent = [puzzles, LeaderboardView.formatDate(entry.createdAt)].filter(Boolean).join(' · ');
      row.querySelector('.lb-coins__value').textContent = GameLogic.formatCoins(entry.coins);
    },

    addMoveTag(row, kind, steps) {
      row.querySelector('.lb-move')?.remove();
      const tag = document.createElement('span');
      tag.className = `lb-move is-${kind}`;
      tag.setAttribute('aria-hidden', 'true');
      tag.textContent = kind === 'up' ? `▲ ${steps}` : kind === 'down' ? `▼ ${steps}` : t('lb.new');
      row.appendChild(tag);
      setTimeout(() => tag.remove(), 2700);
    },

    countUp(el, target) {
      const start = performance.now();
      const duration = 700;
      const step = () => {
        const t = Math.max(0, Math.min(1, (performance.now() - start) / duration));
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = GameLogic.formatCoins(Math.round(target * eased / 100) * 100);
        if (t < 1) requestAnimationFrame(step);
        else el.textContent = GameLogic.formatCoins(target);
      };
      requestAnimationFrame(step);
    },

    /**
     * Draws rows into a list and animates whatever changed since the last draw:
     * rows that changed place glide to their new spot with a ▲/▼ tag,
     * new rows slide in, and rows pushed off the list fade out.
     * Rows are matched by record id, so the same element moves.
     * `fill(row, entry, rank)` writes a row's text (the moderator log passes its own).
     */
    renderAnimated(listEl, rows, { flashIds = null, fill = LeaderboardView.fillRow } = {}) {
      const visible = listEl.offsetParent !== null;
      const animate = visible && !prefersReducedMotion;
      listEl.querySelectorAll('.lb-row.is-leaving').forEach((li) => li.remove());

      const listTop = animate ? listEl.getBoundingClientRect().top : 0;
      const previous = new Map();
      listEl.querySelectorAll('.lb-row').forEach((li) => {
        previous.set(li.dataset.id, { li, top: animate ? li.getBoundingClientRect().top : 0, rank: Number(li.dataset.rank) });
      });
      const firstDraw = previous.size === 0;

      const nextIds = new Set(rows.map((r) => r.entry.id));
      const elements = rows.map(({ entry, rank }) => {
        const old = previous.get(entry.id);
        const li = old ? old.li : LeaderboardView.createRow(entry);
        fill(li, entry, rank);
        return li;
      });
      listEl.replaceChildren(...elements);
      if (!animate) {
        elements.forEach((li) => { li.classList.remove('is-entering', 'moved-up', 'moved-down'); li.style.animationDelay = ''; });
        return;
      }

      // Rows that dropped off: keep them where they were for a moment and fade them out.
      for (const [id, old] of previous) {
        if (nextIds.has(id)) continue;
        const li = old.li;
        li.classList.add('is-leaving');
        li.style.top = `${old.top - listTop}px`;
        li.style.transform = '';
        listEl.appendChild(li);
        const removeRow = () => li.remove();
        li.addEventListener('animationend', removeRow, { once: true });
        setTimeout(removeRow, 900);
      }

      elements.forEach((li, i) => {
        const { entry, rank } = rows[i];
        const old = previous.get(entry.id);
        if (!old) {
          li.classList.add('is-entering');
          if (firstDraw) li.style.animationDelay = `${Math.min(i, 9) * 70}ms`;
          if (!firstDraw || (flashIds && flashIds.has(entry.id))) LeaderboardView.addMoveTag(li, 'new');
          LeaderboardView.countUp(li.querySelector('.lb-coins__value'), entry.coins);
          return;
        }
        const dy = old.top - li.getBoundingClientRect().top;
        if (Math.abs(dy) < 1 && rank === old.rank) return; // unchanged: let any running animation finish
        li.classList.remove('is-entering', 'moved-up', 'moved-down');
        li.style.animationDelay = '';
        void li.offsetWidth; // restart CSS animations on this row
        if (dy) {
          li.style.transition = 'none';
          li.style.transform = `translateY(${dy}px)`;
          void li.offsetHeight;
          li.style.transition = `transform ${LeaderboardView.MOVE_MS}ms cubic-bezier(0.25, 0.8, 0.25, 1)`;
          li.style.transform = '';
          li.addEventListener('transitionend', () => { li.style.transition = ''; }, { once: true });
        }
        if (rank < old.rank) {
          li.classList.add('moved-up');
          LeaderboardView.addMoveTag(li, 'up', old.rank - rank);
        } else if (rank > old.rank) {
          li.classList.add('moved-down');
          LeaderboardView.addMoveTag(li, 'down', rank - old.rank);
        }
      });
    },

    renderTabs() {
      ui.boardTabs.hidden = CONFIG.DURATIONS.length < 2; // one mission length: no tabs needed
      ui.boardTabs.replaceChildren(...CONFIG.DURATIONS.map((d) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'board-tab';
        tab.dataset.duration = String(d);
        tab.textContent = LeaderboardView.durationLabel(d);
        tab.setAttribute('aria-pressed', 'false');
        return tab;
      }));
    },

    /** The leaderboard screen: top 10 for one time setting. */
    render(duration = LeaderboardView.activeDuration, { fresh = false, flashIds = null } = {}) {
      const switchedTab = duration !== LeaderboardView.activeDuration;
      LeaderboardView.activeDuration = duration;
      ui.boardTabs.querySelectorAll('.board-tab').forEach((tab) => {
        tab.setAttribute('aria-pressed', String(Number(tab.dataset.duration) === duration));
      });

      const top = Records.getTop(duration, 10);
      if (fresh || switchedTab) ui.leaderboardList.replaceChildren();
      ui.leaderboardList.hidden = top.length === 0;
      ui.leaderboardEmpty.hidden = top.length > 0;
      say(ui.leaderboardEmpty, 'lb.empty', { duration: () => GameLogic.formatDuration(duration) });
      LeaderboardView.renderAnimated(ui.leaderboardList, top.map((entry, i) => ({ entry, rank: i + 1 })), { flashIds });

      const shared = Records.mode() === 'shared';
      say(ui.leaderboardNote, shared ? 'lb.noteShared' : 'lb.noteLocal');
      say(ui.clearQuestion, shared ? 'clear.qShared' : 'clear.qLocal');
      ui.clearArea.hidden = Records.getAll().length === 0;
      LeaderboardView.hideClearConfirm();
    },

    /** The small top-5 list on the results screen (plus your own row if you placed lower). */
    renderResults() {
      const duration = state.duration;
      const all = Records.getTop(duration, Infinity);
      const rows = all.slice(0, 5).map((entry, i) => ({ entry, rank: i + 1 }));
      const myIndex = all.findIndex((e) => isCurrentPlayer(e));
      if (myIndex >= 5) rows.push({ entry: all[myIndex], rank: myIndex + 1 });
      say(ui.resultsBoardTitle, 'results.top5Board', { board: () => GameLogic.boardName(duration) });
      ui.resultsBoard.hidden = rows.length === 0;
      if (rows.length) LeaderboardView.renderAnimated(ui.resultsBoardList, rows);
    },

    /** Called by leaderboard.js whenever records change (this tab, another tab, or another player). */
    onRecordsChanged(info) {
      const all = Records.getAll();
      const newcomers = all.filter((e) => !LeaderboardView.knownIds.has(e.id));
      LeaderboardView.knownIds = new Set(all.map((e) => e.id));

      if (info.source === 'remote' || info.source === 'self') {
        ui.liveBadge.classList.remove('is-flash');
        void ui.liveBadge.offsetWidth;
        ui.liveBadge.classList.add('is-flash');
      }

      UI.renderBest();
      if (state.screen === 'start' && state.step === 'team') renderTeamCheck(); // someone may have just taken the typed name

      if (state.screen === 'leaderboard') {
        if (info.source === 'load') {
          LeaderboardView.render(LeaderboardView.activeDuration, { fresh: true });
        } else {
          // Someone else just set a score on another tab: jump there so everyone watching sees it land.
          const arrival = newcomers.filter((e) => e.duration !== LeaderboardView.activeDuration && CONFIG.DURATIONS.includes(e.duration)
            && Records.getTop(e.duration, 10).includes(e)).pop();
          if (info.source === 'remote' && arrival) {
            LeaderboardView.render(arrival.duration, { flashIds: new Set([arrival.id]) });
          } else {
            LeaderboardView.render(LeaderboardView.activeDuration);
          }
        }
      }

      if (!ui.overlay.hidden) LeaderboardView.renderResults();
    },

    showClearConfirm() {
      ui.clearBoardBtn.hidden = true;
      ui.clearConfirm.hidden = false;
      ui.clearPassword.value = '';
      ui.clearError.textContent = '';
      ui.clearPassword.focus();
    },

    hideClearConfirm() {
      ui.clearBoardBtn.hidden = false;
      ui.clearConfirm.hidden = true;
      ui.clearPassword.value = '';
      ui.clearError.textContent = '';
    }
  };

  /** Opens the leaderboard screen (from the menu, the results, or index.html#leaderboard). */
  function openLeaderboard(duration = LeaderboardView.activeDuration) {
    if (isBusy()) return;
    Intro.finish({ openStep: false });
    if (state.phase === 'ended') resetToIdle({ showStart: false });
    UI.showScreen('leaderboard');
    ModeratorView.hideUnlock();
    // The list still holds what was shown last time, so anything that changed since then animates into place.
    LeaderboardView.render(duration);
  }

  function closeLeaderboard() {
    UI.showScreen('start');
    Steps.show(state.step);
  }

  /* ---------- Team name ----------
     The team name is what appears on the leaderboard. A name already on
     the board is refused, except by the team that claimed it in this
     browser tab (so "Play Again" keeps the same name). */
  const TEAM_KEY = 'avengers-sorting-swap-player-v1';
  const Team = {
    readOwned() {
      try { return Records.sanitizeName(sessionStorage.getItem(TEAM_KEY)); } catch (e) { return ''; }
    },
    saveOwned(name) {
      try { sessionStorage.setItem(TEAM_KEY, name); } catch (e) { /* this tab only */ }
    },
    clearOwned() {
      try { sessionStorage.removeItem(TEAM_KEY); } catch (e) { /* ignore */ }
    },
    /** '' when the name is fine, otherwise the message to show. */
    problemWith(name) {
      if (!name) return t('team.empty');
      const owned = Team.readOwned();
      const isMine = owned && Records.nameKey(owned) === Records.nameKey(name);
      if (!isMine && Records.isNameTaken(name)) return t('team.taken', { name });
      return '';
    }
  };

  function isCurrentPlayer(entry) {
    return Boolean(state.teamName) && Records.nameKey(entry.name) === Records.nameKey(state.teamName);
  }

  function renderTeamCheck({ showEmpty = false } = {}) {
    const name = Records.sanitizeName(ui.teamName.value);
    const problem = Team.problemWith(name);
    const show = problem && (name || showEmpty);
    ui.teamNameHint.textContent = show ? problem
      : name ? t('team.ok', { name }) : t('team.hint');
    ui.teamNameHint.classList.toggle('is-error', Boolean(show));
    ui.teamNameHint.classList.toggle('is-ok', Boolean(name) && !problem);
    ui.teamName.setAttribute('aria-invalid', String(Boolean(show)));
    return { name, problem };
  }

  function readPlayers() {
    return GameLogic.cleanPlayers(ui.playerInputs.map((input) => input.value), CONFIG.MAX_PLAYERS, Records.sanitizeName);
  }

  function renderPlayersCheck({ showEmpty = false } = {}) {
    const players = readPlayers();
    const missing = players.length === 0;
    ui.playersHint.textContent = missing
      ? (showEmpty ? t('players.need') : t('players.hint'))
      : t(players.length === 1 ? 'players.ready1' : 'players.ready', { n: players.length, max: CONFIG.MAX_PLAYERS });
    ui.playersHint.classList.toggle('is-error', missing && showEmpty);
    ui.playersHint.classList.toggle('is-ok', !missing);
    ui.playerInputs[0].setAttribute('aria-invalid', String(missing && showEmpty));
    return players;
  }

  /** Saves the finished game under the team name (automatic, no extra step). */
  async function saveResult() {
    const coins = GameLogic.coinsFor(state.completedRounds);
    if (coins <= 0 || !state.teamName) return;
    const savingFor = state.gameId;
    const duration = state.duration;
    const board = () => GameLogic.boardName(duration);
    try {
      const { entry, rank, improved } = await Records.submit({ name: state.teamName, players: state.players, coins, puzzles: state.completedRounds, duration: state.duration });
      if (savingFor !== state.gameId) return; // the player already started another game
      if (improved) ui.resultBest.textContent = '';
      else say(ui.resultBest, 'save.stands', { name: entry.name, coins: GameLogic.formatCoins(entry.coins), board });
      if (rank) say(ui.resultsRank, improved ? 'save.savedRank' : 'save.rank', { name: entry.name, rank, board });
      else say(ui.resultsRank, 'save.saved', { name: entry.name });
      LeaderboardView.renderResults();
    } catch (e) {
      if (savingFor === state.gameId) say(ui.resultBest, 'save.fail');
    }
  }

  /** SHA-256 (hex) so the moderator password isn't written in the code as plain text. */
  function sha256Hex(text) {
    const k = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bytes = Array.from(new TextEncoder().encode(text));
    const bitLength = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLength >>> (i * 8)) & 0xff);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < bytes.length; i += 64) {
      const w = new Array(64);
      for (let t = 0; t < 16; t++) w[t] = (bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3];
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let t = 0; t < 64; t++) {
        const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + k[t] + w[t]) | 0;
        const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, hh].forEach((v, idx) => { h[idx] = (h[idx] + v) | 0; });
    }
    return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  /* One moderator password clears the leaderboard and opens the play log.
     It only keeps players out of those screens: anyone who can read this
     page's code or storage can still reach the records. */
  const MODERATOR_PASSWORD_SHA256 = '7be00c3beb7d6b7a3fe06f03ce824a2f29dd0df73b3fe7b6b019f9652415f30f';

  function isModeratorPassword(text) {
    return sha256Hex(String(text).trim()) === MODERATOR_PASSWORD_SHA256;
  }

  async function onClearSubmit(event) {
    event.preventDefault();
    const attempt = ui.clearPassword.value.trim();
    if (!isModeratorPassword(attempt)) {
      say(ui.clearError, attempt ? 'pw.wrongDel' : 'pw.empty');
      ui.clearPassword.select();
      return;
    }
    LeaderboardView.hideClearConfirm();
    try {
      await Records.clear();
    } catch (e) {
      say(ui.leaderboardNote, 'clear.fail');
    }
  }

  /* ---------- Moderator log ----------
     Every finished game (0 coins too), first to latest, drawn like the
     leaderboard. Opens from the leaderboard with the moderator password,
     asked every time, so players can't wander in after a moderator has looked. */
  const ModeratorView = {
    clockId: null,
    loading: true,

    formatWhen(timestamp) {
      try {
        const d = new Date(timestamp);
        const locale = I18N ? I18N.locale : undefined;
        const day = d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
        const time = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
        return `${day}, ${time}`;
      } catch (e) { return ''; }
    },

    /** One game: its place in the order, team and players, when it finished, how long it ran, coins earned. */
    fillRow(row, play, number) {
      row.dataset.rank = String(number);
      row.querySelector('.lb-rank').textContent = String(number);
      row.querySelector('.lb-team').textContent = play.team;
      const players = play.players.join(' · ');
      const playersEl = row.querySelector('.lb-players');
      playersEl.textContent = players;
      playersEl.title = players;
      const meta = row.querySelector('.lb-meta');
      if (!meta.querySelector('.mod-when')) {
        const [when, ago, detail] = ['mod-when', 'mod-ago', 'mod-detail'].map((cls) => {
          const el = document.createElement('span');
          el.className = cls;
          return el;
        });
        meta.replaceChildren(when, ' · ', ago, ' · ', detail);
      }
      meta.querySelector('.mod-when').textContent = t('mod.finished', { when: ModeratorView.formatWhen(play.finishedAt) });
      meta.querySelector('.mod-ago').textContent = GameLogic.formatAgo(Date.now() - play.finishedAt);
      const played = play.duration ? t('mod.played', { clock: GameLogic.formatClock(play.duration) }) : '';
      const puzzles = t(play.puzzles === 1 ? 'lb.puzzle' : 'lb.puzzles', { n: play.puzzles });
      meta.querySelector('.mod-detail').textContent = [played, puzzles].filter(Boolean).join(' · ');
      row.querySelector('.lb-coins__value').textContent = GameLogic.formatCoins(play.coins);
    },

    render({ fresh = false } = {}) {
      const all = Records.plays.getAll();
      if (fresh) ui.modList.replaceChildren();
      ui.modList.hidden = all.length === 0;
      ui.modEmpty.hidden = all.length > 0;
      say(ui.modEmpty, ModeratorView.loading ? 'mod.loading' : 'mod.empty');
      LeaderboardView.renderAnimated(ui.modList, all.map((play, i) => ({ entry: play, rank: i + 1 })), { fill: ModeratorView.fillRow });

      const teams = new Set(all.map((p) => Records.nameKey(p.team))).size;
      ui.modCount.textContent = all.length
        ? `${t(all.length === 1 ? 'mod.games1' : 'mod.games', { n: all.length })} · ${t(teams === 1 ? 'mod.teams1' : 'mod.teams', { n: teams })}`
        : '';
      const shared = Records.plays.mode() === 'shared';
      say(ui.modNote, shared ? 'mod.noteShared' : 'mod.noteLocal');
      say(ui.modClearQuestion, shared ? 'mod.qShared' : 'mod.qLocal');
      ui.modClearArea.hidden = all.length === 0;
    },

    /** Called by leaderboard.js whenever the play log changes (this device or another). */
    onPlaysChanged(info) {
      if (state.screen !== 'moderator') return;
      if (info.source !== 'load') {
        ui.modLiveBadge.classList.remove('is-flash');
        void ui.modLiveBadge.offsetWidth;
        ui.modLiveBadge.classList.add('is-flash');
      }
      const page = document.scrollingElement || document.documentElement;
      const atBottom = page.scrollTop + window.innerHeight >= page.scrollHeight - 160;
      const rowsBefore = ui.modList.querySelectorAll('.lb-row:not(.is-leaving)').length;
      ModeratorView.render({ fresh: info.source === 'load' });
      // A moderator watching the end of the log keeps seeing the newest game.
      const rows = ui.modList.querySelectorAll('.lb-row:not(.is-leaving)');
      if (atBottom && info.source !== 'load' && rows.length > rowsBefore) {
        rows[rows.length - 1].scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    },

    open() {
      UI.showScreen('moderator');
      ModeratorView.hideClear();
      // Like the leaderboard: games logged since the last look slide in.
      ModeratorView.render();
      Records.plays.watch().then(() => {
        ModeratorView.loading = false;
        if (state.screen === 'moderator') ModeratorView.render();
      });
      ModeratorView.startClock();
      ui.modBackBtn.focus();
    },

    close() {
      openLeaderboard();
      ui.modOpenBtn.focus();
    },

    /** Keeps "12 min ago" true while the log is open. */
    startClock() {
      ModeratorView.stopClock();
      ModeratorView.clockId = setInterval(() => ModeratorView.render(), CONFIG.LOG_REFRESH_MS);
    },

    stopClock() {
      if (ModeratorView.clockId !== null) {
        clearInterval(ModeratorView.clockId);
        ModeratorView.clockId = null;
      }
    },

    showUnlock() {
      ui.modOpenBtn.hidden = true;
      ui.modUnlock.hidden = false;
      ui.modPassword.value = '';
      ui.modUnlockError.textContent = '';
      ui.modPassword.focus();
    },

    hideUnlock() {
      ui.modOpenBtn.hidden = false;
      ui.modUnlock.hidden = true;
      ui.modPassword.value = '';
      ui.modUnlockError.textContent = '';
    },

    onUnlockSubmit(event) {
      event.preventDefault();
      const attempt = ui.modPassword.value.trim();
      if (!isModeratorPassword(attempt)) {
        say(ui.modUnlockError, attempt ? 'pw.wrong' : 'pw.empty');
        ui.modPassword.select();
        return;
      }
      ModeratorView.hideUnlock();
      ModeratorView.open();
    },

    showClear() {
      ui.modClearBtn.hidden = true;
      ui.modClearConfirm.hidden = false;
      ui.modClearPassword.value = '';
      ui.modClearError.textContent = '';
      ui.modClearPassword.focus();
    },

    hideClear() {
      ui.modClearBtn.hidden = false;
      ui.modClearConfirm.hidden = true;
      ui.modClearPassword.value = '';
      ui.modClearError.textContent = '';
    },

    async onClearSubmit(event) {
      event.preventDefault();
      const attempt = ui.modClearPassword.value.trim();
      if (!isModeratorPassword(attempt)) {
        say(ui.modClearError, attempt ? 'pw.wrongDel' : 'pw.empty');
        ui.modClearPassword.select();
        return;
      }
      ModeratorView.hideClear();
      ui.modBackBtn.focus();
      try {
        await Records.plays.clear();
      } catch (e) {
        say(ui.modNote, 'mod.clearFail');
      }
    }
  };

  /** Adds the finished game to the moderators' play log (every game, even with 0 coins). */
  function logPlay() {
    if (!state.teamName) return;
    Records.plays.add({
      team: state.teamName,
      players: state.players,
      coins: GameLogic.coinsFor(state.completedRounds),
      puzzles: state.completedRounds,
      duration: state.duration,
      startedAt: state.startedAt,
      finishedAt: Date.now()
    }).catch((e) => console.error(e));
  }

  /* ---------- 4. Game state + flow ---------- */
  const state = {
    phase: 'idle',            // 'idle' | 'warping' | 'playing' | 'transition' | 'ended'
    duration: CONFIG.DEFAULT_DURATION,
    endsAt: 0,
    timerId: null,
    nextRoundTimeoutId: null,
    completedRounds: 0,
    currentRound: 0,
    previousBest: null,       // best record for this time setting when the game ended
    teamName: '',             // chosen in the first sign-in window (this is the leaderboard name)
    players: [],              // 1 to 6 player names from the second window
    step: 'team',             // which sign-in window is showing: 'team' | 'players'
    gameId: 0,                // bumps every game so a slow save can't attach to the next one
    startedAt: 0,             // Date.now() when the clock started, for the moderator log
    screen: 'start'           // 'start' | 'game' | 'leaderboard' | 'moderator'
  };

  const canInteract = () => state.phase === 'playing';
  const isBusy = () => state.phase === 'warping' || state.phase === 'playing' || state.phase === 'transition';

  const Board = {
    cards: () => Array.from(ui.board.querySelectorAll('.card')).filter((c) => !c.classList.contains('card--idle')),
    /** Current order of values. */
    values: () => Array.from(ui.board.querySelectorAll('.card')).map((c) => Number(c.dataset.value))
  };

  /** Window 1 → window 2. */
  function onTeamSubmit(event) {
    event.preventDefault();
    const { name, problem } = renderTeamCheck({ showEmpty: true });
    if (problem) { ui.teamName.focus(); return; }
    state.teamName = name;
    ui.teamLabel.textContent = name;
    UI.renderBest();
    renderPlayersCheck();
    Steps.show('players', { focus: true });
  }

  /** Window 2 → wormhole → game. */
  function onPlayersSubmit(event) {
    event.preventDefault();
    if (isBusy()) return;
    // Someone else may have taken the team name while the players were typing.
    ui.teamName.value = state.teamName;
    const { problem } = renderTeamCheck({ showEmpty: true });
    if (problem) { Steps.show('team', { focus: true }); return; }
    const players = renderPlayersCheck({ showEmpty: true });
    if (!players.length) { ui.playerInputs[0].focus(); return; }
    state.players = players;
    Team.saveOwned(state.teamName);
    launchGame();
  }

  /** Warps into the game. The clock only starts once the warp is over. */
  function launchGame() {
    if (isBusy() || !state.teamName || !state.players.length) return;
    UI.hideResults();
    state.duration = CONFIG.DEFAULT_DURATION;
    state.completedRounds = 0;
    state.currentRound = 0;
    state.previousBest = null;
    state.gameId += 1;
    state.phase = 'warping';
    ui.playerLabel.textContent = state.teamName;
    ui.playersLabel.textContent = state.players.join(' · ');
    UI.renderScore();
    UI.renderTimer(state.duration, state.duration);
    UI.renderIdleBoard();
    UI.setBoardLocked(true);
    UI.setStatus('status.warping');
    UI.renderControls();

    const launchedFor = state.gameId;
    Warp.run({
      onSwap: () => UI.showScreen('game'),
      onDone: () => { if (launchedFor === state.gameId && state.phase === 'warping') beginPlay(); }
    });
  }

  function beginPlay() {
    state.phase = 'playing';
    state.startedAt = Date.now();
    UI.renderControls();
    startRound();
    Timer.start(state.duration);
  }

  function startRound() {
    state.currentRound += 1;
    state.phase = 'playing';
    Swap.cancel();
    UI.renderBoard(GameLogic.generateRoundNumbers());
    UI.setBoardLocked(false);
    UI.renderScore();
    UI.renderPlacement();
    UI.setStatus('status.round', { n: state.currentRound });
  }

  /** Called after every completed move. */
  function evaluateBoard({ fromUserMove = true } = {}) {
    if (!canInteract()) return;
    const values = Board.values();
    const flags = UI.renderPlacement();

    if (GameLogic.isAscending(values)) {
      completeRound();
      return;
    }
    if (fromUserMove) {
      const placed = flags.filter(Boolean).length;
      UI.setStatus('status.notYet', { placed, total: CONFIG.CARD_COUNT }, 'bad');
    }
  }

  function completeRound() {
    state.phase = 'transition';
    Swap.cancel();
    state.completedRounds += 1;
    UI.setBoardLocked(true);
    ui.board.classList.remove('is-locked'); // keep colours bright during the celebration
    UI.renderScore();
    UI.bumpScore();
    UI.playSuccessEffect();
    UI.setStatus('status.solved', { n: state.currentRound, coins: CONFIG.COINS_PER_PUZZLE }, 'good');

    clearTimeout(state.nextRoundTimeoutId);
    state.nextRoundTimeoutId = setTimeout(() => {
      state.nextRoundTimeoutId = null;
      if (state.phase === 'transition') startRound();
    }, CONFIG.NEXT_ROUND_DELAY_MS);
  }

  function endGame() {
    if (state.phase !== 'playing' && state.phase !== 'transition') return;
    Warp.cancel();
    state.phase = 'ended';
    Timer.stop();
    clearTimeout(state.nextRoundTimeoutId);
    state.nextRoundTimeoutId = null;
    Swap.cancel();
    UI.setBoardLocked(true);
    UI.renderTimer(0, state.duration);
    UI.renderControls();
    UI.setStatus('status.timeUp', { coins: GameLogic.formatCoins(GameLogic.coinsFor(state.completedRounds)) });
    state.previousBest = Records.getBest(state.duration);
    UI.showResults(state.completedRounds, state.duration);
    saveResult();
    logPlay();
  }

  /** Stops everything and resets the counters (coins go back to 0). */
  function resetToIdle({ showStart = true, step = state.step } = {}) {
    Warp.cancel();
    Timer.stop();
    clearTimeout(state.nextRoundTimeoutId);
    state.nextRoundTimeoutId = null;
    Swap.cancel();
    state.phase = 'idle';
    state.completedRounds = 0;
    state.currentRound = 0;
    UI.hideResults();
    UI.renderScore();
    UI.renderIdleBoard();
    UI.setBoardLocked(true);
    UI.renderControls();
    UI.renderTimer(CONFIG.DEFAULT_DURATION, CONFIG.DEFAULT_DURATION);
    UI.renderBest();
    UI.setStatus('status.idle');
    if (showStart) {
      UI.showScreen('start');
      Steps.show(step, { focus: true });
    }
  }

  function restartGame() {
    resetToIdle({ showStart: false });
    launchGame();
  }

  /** Clears the sign-in so the next team can enter their names. */
  function newTeam() {
    state.teamName = '';
    state.players = [];
    Team.clearOwned();
    ui.teamName.value = '';
    ui.playerInputs.forEach((input) => { input.value = ''; });
    renderTeamCheck();
    renderPlayersCheck();
    resetToIdle({ step: 'team' });
  }

  /* ---------- 5. Timer (single instance, wall-clock based) ---------- */
  const Timer = {
    start(durationSeconds) {
      Timer.stop(); // never allow two intervals at once
      state.endsAt = performance.now() + durationSeconds * 1000;
      UI.renderTimer(durationSeconds, durationSeconds);
      state.timerId = setInterval(Timer.tick, CONFIG.TICK_MS);
    },
    tick() {
      const remaining = (state.endsAt - performance.now()) / 1000;
      if (remaining <= 0) {
        endGame();
        return;
      }
      UI.renderTimer(remaining, state.duration);
    },
    stop() {
      if (state.timerId !== null) {
        clearInterval(state.timerId);
        state.timerId = null;
      }
    }
  };

  /* ---------- 6. Tap two cards to swap (pointer events: mouse, touch, pen) ----------
     The first tap selects a card (it lifts and glows). Tapping a second card
     swaps the two, with a short glide. Tapping the selected card again
     deselects it. Works for mouse, touch and pen through one path. */
  const Swap = {
    selected: null,

    onPointerDown(event) {
      if (!canInteract() || !event.isPrimary) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const card = event.target.closest('.card');
      if (!card || card.classList.contains('card--idle') || !ui.board.contains(card)) return;
      event.preventDefault(); // no text selection or focus flicker on touch
      Swap.choose(card);
    },

    /** First pick selects, same pick deselects, a different pick swaps. */
    choose(card) {
      if (!canInteract()) return;
      const first = Swap.selected;
      if (!first) { Swap.select(card); return; }
      if (first === card) {
        Swap.clear();
        UI.setStatus('status.deselected');
        return;
      }
      Swap.clear();
      Swap.swap(first, card);
      evaluateBoard();
    },

    select(card) {
      Swap.selected = card;
      card.classList.add('is-selected');
      card.setAttribute('aria-pressed', 'true');
      UI.setStatus('status.selected', { n: GameLogic.formatNumber(Number(card.dataset.value)) });
    },

    clear() {
      const card = Swap.selected;
      Swap.selected = null;
      if (!card) return;
      card.classList.remove('is-selected');
      card.setAttribute('aria-pressed', 'false');
    },

    /** Exchanges two cards' places on the board. */
    swap(a, b) {
      Swap.animateReorder(() => {
        const marker = document.createComment('');
        a.replaceWith(marker);
        b.replaceWith(a);
        marker.replaceWith(b);
      });
      // Re-inserted nodes would replay the deal animation; they are already dealt.
      a.classList.add('is-dealt');
      b.classList.add('is-dealt');
    },

    /** FLIP animation so the two cards glide into each other's spots. */
    animateReorder(mutate) {
      const cards = Board.cards();
      const before = new Map(cards.map((el) => [el, { x: el.offsetLeft, y: el.offsetTop }]));
      mutate();
      if (prefersReducedMotion) return;
      cards.forEach((el) => {
        const prev = before.get(el);
        const dx = prev.x - el.offsetLeft;
        const dy = prev.y - el.offsetTop;
        if (!dx && !dy) return;
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        void el.offsetWidth;
        el.style.transition = `transform ${CONFIG.SWAP_MS}ms ease-out`;
        el.style.transform = '';
        el.addEventListener('transitionend', () => { el.style.transition = ''; }, { once: true });
      });
    },

    /** Used when a puzzle ends, time runs out or the game restarts. */
    cancel() {
      Swap.clear();
      ui.board.querySelectorAll('.card.is-selected').forEach((c) => c.classList.remove('is-selected'));
    }
  };

  /* ---------- 7. Keyboard ----------
     Arrow keys move focus between cards, Enter or Space picks a card
     (same rules as a tap), Escape cancels the selection. */
  function onBoardKeyDown(event) {
    if (!canInteract()) return;
    const card = event.target.closest('.card');
    if (!card) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      Swap.choose(card);
      card.focus();
      return;
    }
    if (event.key === 'Escape' && Swap.selected) {
      event.preventDefault();
      Swap.clear();
      UI.setStatus('status.deselected');
      return;
    }
    const cards = Board.cards();
    const index = cards.indexOf(card);
    let target = null;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') target = index - 1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') target = index + 1;
    if (target === null || target < 0 || target >= cards.length) return;
    event.preventDefault();
    cards[target].focus();
  }

  /* ---------- 8. Background particles ---------- */
  const Particles = {
    canvas: null,
    ctx: null,
    dots: [],
    rafId: null,
    colors: ['159, 232, 184', '62, 224, 122', '200, 164, 90', '120, 255, 170', '195, 203, 198'],

    init() {
      Particles.canvas = $('particles');
      if (!Particles.canvas || prefersReducedMotion) return;
      Particles.ctx = Particles.canvas.getContext('2d');
      if (!Particles.ctx) return;
      Particles.resize();
      window.addEventListener('resize', Particles.resize);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) cancelAnimationFrame(Particles.rafId);
        else Particles.loop();
      });
      Particles.loop();
    },

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { innerWidth: w, innerHeight: h } = window;
      Particles.canvas.width = w * dpr;
      Particles.canvas.height = h * dpr;
      Particles.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(70, (w * h) / 22000));
      Particles.dots = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.8 + 0.4,
        vy: -(Math.random() * 0.25 + 0.05),
        vx: (Math.random() - 0.5) * 0.15,
        a: Math.random() * 0.5 + 0.2,
        c: Particles.colors[Math.floor(Math.random() * Particles.colors.length)]
      }));
    },

    loop() {
      const { ctx, dots } = Particles;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < -5) { d.y = h + 5; d.x = Math.random() * w; }
        if (d.x < -5) d.x = w + 5;
        if (d.x > w + 5) d.x = -5;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${d.c}, ${d.a})`;
        ctx.shadowBlur = 8;
        ctx.shadowColor = `rgba(${d.c}, 0.8)`;
        ctx.fill();
      }
      Particles.rafId = requestAnimationFrame(Particles.loop);
    }
  };

  /* ---------- 9. Opening logo, sign-in windows, wormhole warp ---------- */

  /** The logo fades in on black, then the first sign-in window pops up. Any tap or key skips it. */
  const Intro = {
    done: false,
    timer: null,

    start() {
      ui.intro.hidden = false;
      document.body.classList.add('is-intro');
      Intro.timer = setTimeout(() => Intro.finish(), prefersReducedMotion ? 1600 : CONFIG.INTRO_HOLD_MS);
      ui.intro.addEventListener('pointerdown', () => Intro.finish());
      window.addEventListener('keydown', Intro.onKey);
    },

    onKey(event) {
      if (Intro.done) return;
      event.preventDefault();
      Intro.finish();
    },

    finish({ openStep = true } = {}) {
      if (Intro.done) return;
      Intro.done = true;
      clearTimeout(Intro.timer);
      window.removeEventListener('keydown', Intro.onKey);
      document.body.classList.remove('is-intro');
      ui.intro.classList.add('is-leaving');
      setTimeout(() => { ui.intro.hidden = true; }, prefersReducedMotion ? 0 : 800);
      if (openStep && state.screen === 'start') {
        Steps.show(state.step, { focus: window.matchMedia('(pointer: fine)').matches });
      }
    }
  };

  /** The two "system windows": team name, then player names. */
  const Steps = {
    timer: null,

    show(step, { focus = false } = {}) {
      const target = step === 'players' ? ui.playersStep : ui.teamStep;
      const other = step === 'players' ? ui.teamStep : ui.playersStep;
      state.step = step;
      if (step === 'players') ui.teamLabel.textContent = state.teamName;

      const open = () => {
        other.hidden = true;
        other.classList.remove('is-opening', 'is-closing');
        target.hidden = false;
        target.classList.remove('is-opening', 'is-closing');
        void target.offsetWidth; // restart the pop-up animation
        if (!prefersReducedMotion) target.classList.add('is-opening');
        if (focus) {
          const input = step === 'players' ? (ui.playerInputs.find((el) => !el.value.trim()) || ui.playerInputs[0]) : ui.teamName;
          input.focus({ preventScroll: true });
        }
      };

      clearTimeout(Steps.timer);
      if (!other.hidden && !prefersReducedMotion && state.screen === 'start') {
        // The current window folds shut, then the next one pops up in the same place.
        other.classList.remove('is-opening');
        other.classList.add('is-closing');
        Steps.timer = setTimeout(open, 320);
      } else {
        open();
      }
    }
  };

  /** Full-screen wormhole: the page zooms into a green tunnel, then the game screen arrives. */
  const Warp = {
    rafId: null,
    timers: [],
    running: false,
    SWAP_MS: 1450,   // flash + switch to the game screen
    END_MS: 2050,    // tunnel gone, the clock starts
    colors: ['234, 255, 241', '140, 255, 190', '62, 224, 122', '182, 255, 92', '200, 164, 90'],

    newStar(initial) {
      return {
        a: Math.random() * Math.PI * 2,
        r: 0.03 + Math.random() * 0.55,
        z: initial ? 0.15 + Math.random() * 1.1 : 1.05 + Math.random() * 0.35,
        c: Warp.colors[Math.floor(Math.random() * Warp.colors.length)]
      };
    },

    run({ onSwap, onDone }) {
      Warp.cancel();
      const ctx = !prefersReducedMotion && ui.warpCanvas.getContext ? ui.warpCanvas.getContext('2d') : null;
      if (!ctx) { onSwap(); onDone(); return; }

      Warp.running = true;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ui.warpCanvas.width = Math.round(w * dpr);
      ui.warpCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ui.warp.classList.remove('is-leaving', 'is-flash');
      ui.warp.hidden = false;
      document.body.classList.add('is-warping');

      // Zoom the page into the middle of the screen.
      const app = ui.app;
      app.classList.remove('is-arriving');
      app.style.transformOrigin = `50% ${h / 2 - app.getBoundingClientRect().top}px`;
      void app.offsetWidth;
      app.classList.add('is-warping-out');

      const stars = Array.from({ length: Math.round(Math.max(160, Math.min(420, (w * h) / 2600))) }, () => Warp.newStar(true));
      const start = performance.now();
      let last = start;
      let swapped = false;

      const swap = () => {
        if (swapped) return;
        swapped = true;
        ui.warp.classList.add('is-flash', 'is-leaving');
        app.style.transition = 'none';
        app.classList.remove('is-warping-out');
        app.style.transformOrigin = '';
        onSwap();
        void app.offsetWidth;
        app.style.transition = '';
        app.classList.add('is-arriving');
        Warp.timers.push(setTimeout(() => app.classList.remove('is-arriving'), 900));
      };
      const finish = () => {
        if (!Warp.running) return;
        swap();
        Warp.stop();
        onDone();
      };

      const frame = () => {
        const now = performance.now();
        const t = now - start;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        Warp.draw(ctx, w, h, t, dt, stars);
        if (t >= Warp.SWAP_MS) swap();
        if (t >= Warp.END_MS) { finish(); return; }
        Warp.rafId = requestAnimationFrame(frame);
      };
      Warp.rafId = requestAnimationFrame(frame);
      // If animation frames stall (e.g. the tab is in the background), still get into the game.
      Warp.timers.push(setTimeout(finish, Warp.END_MS + 600));
    },

    draw(ctx, w, h, t, dt, stars) {
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.hypot(cx, cy);
      const k = Math.min(1, t / 1400);
      const speed = 0.35 + 3.4 * k * k;        // depth travelled per second, accelerating
      const dark = Math.min(1, t / 650);        // the tunnel closes in over the page

      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, `rgba(225, 255, 236, ${0.95 * dark})`);
      g.addColorStop(0.05, `rgba(62, 224, 122, ${0.8 * dark})`);
      g.addColorStop(0.22, `rgba(8, 64, 32, ${0.85 * dark})`);
      g.addColorStop(1, `rgba(0, 4, 2, ${dark})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = 'lighter';
      // Tunnel rings rushing past.
      const spin = (t / 1000) * 1.4;
      const ringBase = Math.min(w, h) * 0.12;
      for (let i = 0; i < 16; i++) {
        let z = (i / 16 - (t / 1000) * (0.25 + 0.6 * k)) % 1;
        if (z < 0) z += 1;
        z = z * 1.6 + 0.05;
        const r = ringBase / z;
        if (r > R * 1.4) continue;
        const alpha = Math.max(0, Math.min(1, (1.65 - z) / 1.2)) * 0.5 * (0.35 + 0.65 * dark);
        ctx.strokeStyle = `rgba(62, 224, 122, ${alpha})`;
        ctx.lineWidth = Math.max(1, 2.6 / z);
        ctx.beginPath();
        ctx.ellipse(cx + Math.sin(spin * 2 + i) * (5 / z), cy + Math.cos(spin * 1.5 + i) * (4 / z), r, r * 0.9, spin + i * 0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Star streaks, swirling as they fly out.
      ctx.lineCap = 'round';
      for (const s of stars) {
        s.z -= speed * dt;
        s.a += dt * (0.5 + 1.4 * k);
        if (s.z <= 0.03) { Object.assign(s, Warp.newStar(false)); continue; }
        const tail = Math.min(s.z + 0.02 + speed * 0.07, 1.6);
        const dx = Math.cos(s.a) * s.r * R;
        const dy = Math.sin(s.a) * s.r * R;
        const alpha = Math.max(0, Math.min(1, 1.3 - s.z));
        ctx.strokeStyle = `rgba(${s.c}, ${alpha})`;
        ctx.lineWidth = Math.max(0.6, 2.6 * (1 - s.z / 1.4));
        ctx.beginPath();
        ctx.moveTo(cx + dx / tail, cy + dy / tail);
        ctx.lineTo(cx + dx / s.z, cy + dy / s.z);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    },

    stop() {
      cancelAnimationFrame(Warp.rafId);
      Warp.rafId = null;
      Warp.running = false;
      document.body.classList.remove('is-warping');
      // Let the tunnel finish fading, then take it away.
      setTimeout(() => { if (!Warp.running) { ui.warp.hidden = true; ui.warp.classList.remove('is-leaving', 'is-flash'); } }, 450);
    },

    /** Stops a warp that is still running (restart, quit, time up). */
    cancel() {
      Warp.timers.forEach(clearTimeout);
      Warp.timers = [];
      if (!Warp.running) return;
      Warp.stop();
      ui.app.classList.remove('is-warping-out', 'is-arriving');
      ui.app.style.transformOrigin = '';
      ui.warp.hidden = true;
    }
  };

  /** When time runs out: the cut-out figure rises in a green aura, then the mission report appears. */
  const Finale = {
    timer: null,

    start() {
      clearTimeout(Finale.timer);
      ui.finale.classList.remove('is-revealed');
      ui.finale.hidden = false; // un-hiding restarts every CSS animation in the scene
      ui.overlay.classList.add('is-finale');
      if (prefersReducedMotion) { Finale.reveal(); return; }
      ui.overlay.classList.add('is-revealing');
      Embers.start();
      Finale.timer = setTimeout(Finale.reveal, CONFIG.FINALE_MS);
    },

    isRevealing: () => !ui.overlay.hidden && ui.overlay.classList.contains('is-revealing'),

    /** Brings in the mission report (after the timer, or straight away on a tap or key). */
    reveal() {
      clearTimeout(Finale.timer);
      if (ui.overlay.hidden || ui.finale.classList.contains('is-revealed')) return;
      ui.overlay.classList.remove('is-revealing');
      ui.finale.classList.add('is-revealed');
      ui.playAgainBtn.focus({ preventScroll: true });
    },

    stop() {
      clearTimeout(Finale.timer);
      ui.overlay.classList.remove('is-revealing', 'is-finale');
      ui.finale.classList.remove('is-revealed');
      ui.finale.hidden = true;
      Embers.stop();
    }
  };

  /** Green embers drifting up around the finale figure. */
  const Embers = {
    ctx: null,
    list: [],
    rafId: null,
    w: 0,
    h: 0,
    colors: ['150, 255, 195', '62, 224, 122', '182, 255, 92', '230, 255, 240'],

    start() {
      if (prefersReducedMotion) return;
      Embers.ctx = Embers.ctx || ui.finaleEmbers.getContext('2d');
      if (!Embers.ctx) return;
      Embers.stop();
      Embers.resize();
      window.addEventListener('resize', Embers.resize);
      const count = Math.round(Math.max(50, Math.min(120, (Embers.w * Embers.h) / 9000)));
      Embers.list = Array.from({ length: count }, () => Embers.make(true));
      let last = performance.now();
      const loop = () => {
        const now = performance.now();
        Embers.draw(Math.min(0.05, (now - last) / 1000), now);
        last = now;
        Embers.rafId = requestAnimationFrame(loop);
      };
      Embers.rafId = requestAnimationFrame(loop);
    },

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      Embers.w = window.innerWidth;
      Embers.h = window.innerHeight;
      ui.finaleEmbers.width = Math.round(Embers.w * dpr);
      ui.finaleEmbers.height = Math.round(Embers.h * dpr);
      Embers.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    make(initial) {
      const spread = Math.min(Embers.w, 900) * 0.55;
      return {
        x: Embers.w / 2 + (Math.random() + Math.random() - 1) * spread, // gathered around the figure
        y: initial ? Math.random() * Embers.h : Embers.h + 10,
        vy: -(30 + Math.random() * 110),
        vx: (Math.random() - 0.5) * 24,
        r: 0.7 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        c: Embers.colors[Math.floor(Math.random() * Embers.colors.length)]
      };
    },

    draw(dt, now) {
      const { ctx, w, h } = Embers;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const p of Embers.list) {
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(now / 650 + p.phase) * 16) * dt;
        if (p.y < -12) Object.assign(p, Embers.make(false));
        const fade = Math.max(0, Math.min(1, p.y / h + 0.15));
        const alpha = fade * (0.45 + 0.55 * Math.abs(Math.sin(now / 280 + p.phase)));
        ctx.fillStyle = `rgba(${p.c}, ${alpha * 0.25})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${p.c}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    },

    stop() {
      cancelAnimationFrame(Embers.rafId);
      Embers.rafId = null;
      window.removeEventListener('resize', Embers.resize);
      if (Embers.ctx) Embers.ctx.clearRect(0, 0, Embers.w, Embers.h);
    }
  };

  /* ---------- 10. Init ---------- */
  /** Language switched: redraw the text that is built from data (most text updates itself through i18n.js). */
  function onLanguageChange() {
    renderTeamCheck({ showEmpty: ui.teamNameHint.classList.contains('is-error') });
    renderPlayersCheck({ showEmpty: ui.playersHint.classList.contains('is-error') });
    UI.renderBest();
    ui.board.querySelectorAll('.card:not(.card--idle)').forEach((card) => {
      card.setAttribute('aria-roledescription', t('card.role'));
      card.setAttribute('aria-label', t('card.aria', { n: GameLogic.formatNumber(Number(card.dataset.value)) }));
    });
    if (state.screen === 'leaderboard') LeaderboardView.render(LeaderboardView.activeDuration, { fresh: true });
    if (state.screen === 'moderator') ModeratorView.render({ fresh: true });
    if (!ui.overlay.hidden && !ui.resultsBoard.hidden) {
      ui.resultsBoardList.replaceChildren();
      LeaderboardView.renderResults();
    }
  }

  function init() {
    if (I18N) {
      I18N.init();
      I18N.onChange(onLanguageChange);
    }
    ui.teamStep.addEventListener('submit', onTeamSubmit);
    ui.playersStep.addEventListener('submit', onPlayersSubmit);
    ui.playersBackBtn.addEventListener('click', () => {
      if (state.teamName) ui.teamName.value = state.teamName;
      renderTeamCheck();
      Steps.show('team', { focus: true });
    });
    ui.teamName.addEventListener('input', () => renderTeamCheck());
    ui.playerInputs.forEach((input, i) => {
      input.addEventListener('input', () => renderPlayersCheck());
      // Enter moves to the next player; Enter on an empty box (or the last one) starts the game.
      input.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const next = ui.playerInputs[i + 1];
        if (input.value.trim() && next) next.focus();
        else ui.startBtn.click();
      });
    });

    // A tap or key during the finale skips straight to the mission report.
    ui.overlay.addEventListener('click', (event) => {
      if (Finale.isRevealing()) { event.preventDefault(); Finale.reveal(); }
    });
    window.addEventListener('keydown', (event) => {
      if (Finale.isRevealing() && ['Enter', ' ', 'Escape'].includes(event.key)) { event.preventDefault(); Finale.reveal(); }
    });

    ui.restartBtn.addEventListener('click', restartGame);
    ui.playAgainBtn.addEventListener('click', restartGame);
    ui.changeSettingsBtn.addEventListener('click', newTeam);
    ui.quitBtn.addEventListener('click', () => resetToIdle({ step: 'players' }));
    ui.openBoardBtn.addEventListener('click', () => openLeaderboard(CONFIG.DEFAULT_DURATION));
    ui.resultsBoardBtn.addEventListener('click', () => openLeaderboard(state.duration));
    ui.boardBackBtn.addEventListener('click', closeLeaderboard);
    window.addEventListener('hashchange', () => {
      if (location.hash === '#leaderboard' && state.screen !== 'leaderboard') openLeaderboard();
      else if (!location.hash && state.screen === 'leaderboard') closeLeaderboard();
    });

    ui.boardTabs.addEventListener('click', (event) => {
      const tab = event.target.closest('.board-tab');
      if (tab) LeaderboardView.render(Number(tab.dataset.duration));
    });
    ui.clearBoardBtn.addEventListener('click', LeaderboardView.showClearConfirm);
    ui.clearNoBtn.addEventListener('click', () => { LeaderboardView.hideClearConfirm(); ui.clearBoardBtn.focus(); });
    ui.clearConfirm.addEventListener('submit', onClearSubmit);
    LeaderboardView.renderTabs();
    LeaderboardView.knownIds = new Set(Records.getAll().map((e) => e.id));
    Records.subscribe(LeaderboardView.onRecordsChanged);

    // Moderator log: password box on the leaderboard, then its own screen.
    ui.modOpenBtn.addEventListener('click', ModeratorView.showUnlock);
    ui.modUnlockNoBtn.addEventListener('click', () => { ModeratorView.hideUnlock(); ui.modOpenBtn.focus(); });
    ui.modUnlock.addEventListener('submit', ModeratorView.onUnlockSubmit);
    ui.modBackBtn.addEventListener('click', ModeratorView.close);
    ui.modClearBtn.addEventListener('click', ModeratorView.showClear);
    ui.modClearNoBtn.addEventListener('click', () => { ModeratorView.hideClear(); ui.modClearBtn.focus(); });
    ui.modClearConfirm.addEventListener('submit', ModeratorView.onClearSubmit);
    [[ui.modUnlock, ui.modUnlockNoBtn], [ui.modClearConfirm, ui.modClearNoBtn]].forEach(([form, cancelBtn]) => {
      form.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); cancelBtn.click(); } });
    });
    Records.plays.subscribe(ModeratorView.onPlaysChanged);

    ui.board.addEventListener('pointerdown', Swap.onPointerDown);
    ui.board.addEventListener('keydown', onBoardKeyDown);
    // Block native HTML drag images, text selection and long-press menus on cards.
    ui.board.addEventListener('dragstart', (e) => e.preventDefault());
    ui.board.addEventListener('contextmenu', (e) => { if (e.target.closest('.card')) e.preventDefault(); });

    const openedOnBoard = location.hash === '#leaderboard'; // read before the start screen clears the hash
    ui.teamName.value = Team.readOwned();
    renderTeamCheck();
    renderPlayersCheck();
    resetToIdle({ showStart: false });
    UI.showScreen('start');
    if (openedOnBoard) {
      // A second screen showing only the board: no opening logo.
      Intro.done = true;
      ui.intro.hidden = true;
      openLeaderboard(CONFIG.DEFAULT_DURATION);
    } else {
      Intro.start();
    }
    Particles.init();

    // Expose a read-only peek for debugging/automated tests.
    window.AvengersSortingGame = {
      logic: GameLogic,
      getState: () => ({ phase: state.phase, completedRounds: state.completedRounds, coins: GameLogic.coinsFor(state.completedRounds),
        screen: state.screen, step: state.step, teamName: state.teamName, players: state.players.slice(),
        currentRound: state.currentRound, duration: state.duration, values: Board.values() })
    };
  }

  init();
})();
