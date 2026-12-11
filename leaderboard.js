/* =========================================================
   Avengers: Number Sorting Challenge — leaderboard records
   Keeps every saved record (nickname, coins, puzzles, time
   setting, date) and tells the page whenever they change, so
   the leaderboard can update in real time. Also keeps the
   moderators' play log: one entry for every finished game.

   Where records live:
   • Opened as a normal file / website: in this browser's
     localStorage. Records survive reloads, and every open tab
     or window of the game on the same device updates live
     (e.g. a second screen showing index.html#leaderboard).
   • Opened as a published Claude artifact: in the artifact's
     shared database, so scores from every player's device
     appear on every screen live. Falls back to localStorage
     whenever the shared database isn't available.

   Public API (window.Leaderboard):
     ready                                    -> Promise, resolves once records are loaded
     mode()                                   -> 'local' | 'shared'
     subscribe(fn)                            -> calls fn(info) on every change; returns unsubscribe
     submit({ name, players, coins, puzzles, duration })
                                              -> Promise<{ entry, rank, improved }>
                                                 One record per name and time setting:
                                                 a lower score never replaces a higher one.
     isNameTaken(name)                        -> true if the name is already on the board
     nameKey(name)                            -> case-insensitive key used to compare names
     getAll()                                 -> every record, best first
     getTop(duration, limit)                  -> entries, best first
     getBest(duration)                        -> top entry or null
     rankFor(duration, coins)                 -> rank a new score would get
     count(duration)                          -> number of records
     clear()                                  -> Promise, deletes all records
     sanitizeName(text)                       -> cleaned nickname or ''
     getLastName() / setLastName(name)        -> remembered nickname

   Play log (window.Leaderboard.plays), every finished game, first to latest:
     plays.watch()                            -> Promise; starts live updates of the log
                                                 (call before reading it; only the moderator screen needs it)
     plays.add({ team, players, coins, puzzles, duration, startedAt, finishedAt })
                                              -> Promise<play>, logs one finished game
     plays.getAll()                           -> every logged game, first played first
     plays.count()                            -> number of logged games
     plays.subscribe(fn)                      -> calls fn(info) on every change; returns unsubscribe
     plays.clear()                            -> Promise, deletes the whole log
     plays.mode()                             -> 'local' | 'shared'
   ========================================================= */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'avengers-sorting-swap-leaderboard-v1';
  const LAST_NAME_KEY = 'avengers-sorting-swap-last-nickname-v1';
  const SHARED_COLLECTION = 'scores';
  const MAX_NAME_LENGTH = 12;
  const MAX_PLAYERS = 6;
  const MAX_RECORDS_PER_DURATION = 100;
  const SHARED_QUERY_LIMIT = 500;
  const SHARED_CONNECT_TIMEOUT_MS = 10000;
  const PLAYS_KEY = 'avengers-sorting-swap-plays-v1';
  const PLAYS_COLLECTION = 'plays';
  const MAX_LOCAL_PLAYS = 2000;     // oldest games drop off this device's log after this many
  const PLAYS_QUERY_LIMIT = 1000;   // the shared log shows the latest this many games

  /* ---------- small helpers ---------- */
  const memoryStore = {};
  const local = {
    get(key) {
      try { return root.localStorage ? root.localStorage.getItem(key) : (memoryStore[key] ?? null); }
      catch (e) { return memoryStore[key] ?? null; }
    },
    set(key, value) {
      memoryStore[key] = value;
      try { if (root.localStorage) root.localStorage.setItem(key, value); } catch (e) { /* memory copy is kept */ }
    },
    remove(key) {
      delete memoryStore[key];
      try { if (root.localStorage) root.localStorage.removeItem(key); } catch (e) { /* ignore */ }
    }
  };

  function sanitizeName(text) {
    return String(text ?? '')
      .replace(/[\u0000-\u001f\u007f<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_NAME_LENGTH)
      .trim();
  }

  function cleanPlayers(list) {
    return Array.isArray(list) ? list.map(sanitizeName).filter(Boolean).slice(0, MAX_PLAYERS) : [];
  }

  /** Records can come from other devices, so every field is checked and cleaned. */
  function normalizeEntry(raw, fallbackId) {
    if (!raw || typeof raw !== 'object') return null;
    const name = sanitizeName(raw.name);
    const coins = Number(raw.coins);
    const duration = Number(raw.duration);
    if (!name || !Number.isFinite(coins) || !Number.isFinite(duration)) return null;
    return {
      id: String(raw.id || fallbackId || ''),
      name,
      coins: Math.max(0, Math.round(coins)),
      puzzles: Math.max(0, Math.round(Number(raw.puzzles) || 0)),
      players: cleanPlayers(raw.players),
      duration,
      createdAt: Number(raw.createdAt) || 0
    };
  }

  /** Higher coins first; on a tie, the earlier record keeps the higher place. */
  function compareEntries(a, b) {
    return (b.coins - a.coins) || (a.createdAt - b.createdAt) || (a.id < b.id ? -1 : 1);
  }

  /** Names compare without case or accents-by-composition: "Thor" and "THOR" are the same player. */
  function nameKey(name) {
    return sanitizeName(name).normalize('NFC').toLocaleLowerCase();
  }

  /** Stable record id per name + time setting, so a player keeps one row per board. */
  function recordId(name, duration) {
    const bytes = new TextEncoder().encode(nameKey(name));
    let hex = '';
    bytes.forEach((b) => { hex += b.toString(16).padStart(2, '0'); });
    return `d${duration}-${hex}`;
  }

  /* ---------- in-memory cache + change notifications ---------- */
  let entries = [];
  let currentMode = 'local';
  const listeners = new Set();

  function setEntries(next, info) {
    entries = next.filter(Boolean).sort(compareEntries);
    const payload = { mode: currentMode, ...info };
    listeners.forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- local backend (localStorage) ---------- */
  function readLocal() {
    try {
      const parsed = JSON.parse(local.get(STORAGE_KEY));
      return Array.isArray(parsed) ? parsed.map((e) => normalizeEntry(e)).filter(Boolean) : [];
    } catch (e) {
      return [];
    }
  }

  function pruneDuration(all, duration) {
    const same = all.filter((e) => e.duration === duration).sort(compareEntries);
    const keep = new Set(same.slice(0, MAX_RECORDS_PER_DURATION).map((e) => e.id));
    return all.filter((e) => e.duration !== duration || keep.has(e.id));
  }

  const localBackend = {
    start() {
      setEntries(readLocal(), { source: 'load' });
      // Another tab or window of the game saved or cleared a record: update live.
      if (root.addEventListener) {
        root.addEventListener('storage', (event) => {
          if (currentMode !== 'local') return;
          if (event.key === STORAGE_KEY || event.key === null) setEntries(readLocal(), { source: 'remote' });
        });
      }
    },
    async add(entry) {
      const next = pruneDuration([...readLocal().filter((e) => e.id !== entry.id), entry], entry.duration);
      local.set(STORAGE_KEY, JSON.stringify(next));
      setEntries(next, { source: 'self', addedId: entry.id });
    },
    async clear() {
      local.remove(STORAGE_KEY);
      setEntries([], { source: 'self' });
    }
  };

  /* ---------- shared backend (Claude artifact database) ---------- */
  let sharedCollection = null;

  function startShared(db) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => { if (!settled) { settled = true; resolve(ok); } };
      const timer = setTimeout(() => finish(false), SHARED_CONNECT_TIMEOUT_MS);
      const collection = db.collection(SHARED_COLLECTION);
      const query = collection.orderBy('coins', 'desc').limit(SHARED_QUERY_LIMIT);
      query.onSnapshot(
        (snap) => {
          const list = snap.docs.map((d) => normalizeEntry({ ...d.data(), id: d.id }, d.id));
          if (!settled) {
            if (snap.metadata.fromCache) return; // wait for a confirmed answer before switching over
            clearTimeout(timer);
            sharedCollection = collection;
            currentMode = 'shared';
            finish(true);
            setEntries(list, { source: 'load' });
            return;
          }
          if (currentMode === 'shared') setEntries(list, { source: 'remote' });
        },
        () => {
          // Lost the shared board: keep playing with this device's records.
          clearTimeout(timer);
          if (currentMode === 'shared') {
            currentMode = 'local';
            sharedCollection = null;
            setEntries(readLocal(), { source: 'load' });
          }
          finish(false);
        }
      );
    });
  }

  const sharedBackend = {
    async add(entry) {
      const { id, ...body } = entry;
      await sharedCollection.doc(id).set(body);
      // The live snapshot delivers the new record; nudge listeners now in case it lags.
      const known = entries.find((e) => e.id === id);
      if (!known || known.coins !== entry.coins) {
        setEntries([...entries.filter((e) => e.id !== id), entry], { source: 'self', addedId: id });
      }
    },
    async clear() {
      const snap = await sharedCollection.get();
      for (const doc of snap.docs) {
        await sharedCollection.doc(doc.id).delete();
      }
    }
  };

  /* ---------- play log (every finished game, for moderators) ----------
     Stored next to the scores: in localStorage, or in the shared
     database's "plays" collection when the scores are shared. */
  let sharedDb = null;             // set once the shared scores connect
  let playsSharedFailed = false;   // the shared play log stopped answering: use this device's log
  let plays = [];
  let playsWatching = null;        // Promise, once watch() has been called
  const playListeners = new Set();

  function normalizePlay(raw, fallbackId) {
    if (!raw || typeof raw !== 'object') return null;
    const team = sanitizeName(raw.team);
    const finishedAt = Number(raw.finishedAt);
    if (!team || !Number.isFinite(finishedAt) || finishedAt <= 0) return null;
    const startedAt = Number(raw.startedAt);
    return {
      id: String(raw.id || fallbackId || ''),
      team,
      players: cleanPlayers(raw.players),
      coins: Math.max(0, Math.round(Number(raw.coins) || 0)),
      puzzles: Math.max(0, Math.round(Number(raw.puzzles) || 0)),
      duration: Math.max(0, Number(raw.duration) || 0),
      startedAt: Number.isFinite(startedAt) && startedAt > 0 && startedAt <= finishedAt ? startedAt : 0,
      finishedAt
    };
  }

  /** First finished first; games that finished in the same millisecond keep a fixed order. */
  function comparePlays(a, b) {
    return (a.finishedAt - b.finishedAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  function playsMode() {
    return currentMode === 'shared' && sharedDb && !playsSharedFailed ? 'shared' : 'local';
  }

  function setPlays(next, info) {
    plays = next.filter(Boolean).sort(comparePlays);
    const payload = { mode: playsMode(), ...info };
    playListeners.forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } });
  }

  function readLocalPlays() {
    try {
      const parsed = JSON.parse(local.get(PLAYS_KEY));
      return Array.isArray(parsed) ? parsed.map((p) => normalizePlay(p)).filter(Boolean) : [];
    } catch (e) {
      return [];
    }
  }

  function watchSharedPlays() {
    return new Promise((resolve) => {
      let first = true;
      const timer = setTimeout(resolve, SHARED_CONNECT_TIMEOUT_MS);
      const query = sharedDb.collection(PLAYS_COLLECTION).orderBy('finishedAt', 'desc').limit(PLAYS_QUERY_LIMIT);
      query.onSnapshot(
        (snap) => {
          if (playsMode() !== 'shared') return;
          const list = snap.docs.map((d) => normalizePlay({ ...d.data(), id: d.id }, d.id));
          setPlays(list, { source: first ? 'load' : 'remote' });
          if (first) { first = false; clearTimeout(timer); resolve(); }
        },
        () => {
          // Lost the shared log: show (and keep logging to) this device's log instead.
          clearTimeout(timer);
          playsSharedFailed = true;
          setPlays(readLocalPlays(), { source: 'load' });
          resolve();
        }
      );
    });
  }

  /** Starts live updates of the play log. Safe to call more than once. */
  function watchPlays() {
    if (!playsWatching) {
      playsWatching = ready.then(() => {
        if (root.addEventListener) {
          // Another tab or window on this device logged or cleared a game.
          root.addEventListener('storage', (event) => {
            if (playsMode() === 'local' && (event.key === PLAYS_KEY || event.key === null)) setPlays(readLocalPlays(), { source: 'remote' });
          });
        }
        if (playsMode() === 'shared') return watchSharedPlays();
        setPlays(readLocalPlays(), { source: 'load' });
        return undefined;
      });
    }
    return playsWatching;
  }

  async function addPlay({ team, players = [], coins = 0, puzzles = 0, duration = 0, startedAt = 0, finishedAt = Date.now() }) {
    const id = `p${finishedAt}-${Math.random().toString(36).slice(2, 8)}`;
    const play = normalizePlay({ id, team, players, coins, puzzles, duration, startedAt, finishedAt });
    if (!play) throw new Error('A team name is required');
    if (playsMode() === 'shared') {
      const { id: docId, ...body } = play;
      await sharedDb.collection(PLAYS_COLLECTION).doc(docId).set(body);
      // The live snapshot delivers it too; show it now in case that lags.
      if (!plays.some((p) => p.id === docId)) setPlays([...plays, play], { source: 'self', addedId: docId });
    } else {
      const next = [...readLocalPlays().filter((p) => p.id !== id), play].sort(comparePlays).slice(-MAX_LOCAL_PLAYS);
      local.set(PLAYS_KEY, JSON.stringify(next));
      setPlays(next, { source: 'self', addedId: id });
    }
    return play;
  }

  async function clearPlays() {
    if (playsMode() === 'shared') {
      const collection = sharedDb.collection(PLAYS_COLLECTION);
      const snap = await collection.get();
      for (const doc of snap.docs) {
        await collection.doc(doc.id).delete();
      }
    } else {
      local.remove(PLAYS_KEY);
    }
    setPlays([], { source: 'self' });
  }

  const Plays = {
    watch: watchPlays,
    add: addPlay,
    clear: clearPlays,
    getAll: () => plays.slice(),
    count: () => plays.length,
    subscribe(fn) {
      playListeners.add(fn);
      return () => playListeners.delete(fn);
    },
    mode: playsMode
  };

  /* ---------- start up ---------- */
  async function connect() {
    localBackend.start();
    const claude = root.claude;
    if (!claude || typeof claude.use !== 'function') return;
    try {
      const db = await claude.use('db');
      if (db && await startShared(db)) sharedDb = db;
    } catch (e) {
      /* stay local */
    }
  }

  const ready = connect();

  /* ---------- public API ---------- */
  function getTop(duration, limit = 10) {
    return entries.filter((e) => e.duration === duration).slice(0, limit);
  }

  function getAll() {
    return entries.slice();
  }

  function getBest(duration) {
    return getTop(duration, 1)[0] || null;
  }

  function count(duration) {
    return entries.filter((e) => e.duration === duration).length;
  }

  /** The place a new score would take (ties go below existing records). */
  function rankFor(duration, coins) {
    return entries.filter((e) => e.duration === duration && e.coins >= coins).length + 1;
  }

  function isNameTaken(name) {
    const key = nameKey(name);
    return Boolean(key) && entries.some((e) => nameKey(e.name) === key);
  }

  function rankOf(id, duration) {
    const rank = getTop(duration, Infinity).findIndex((e) => e.id === id) + 1;
    return rank > 0 ? rank : null;
  }

  async function submit({ name, players = [], coins, puzzles, duration }) {
    const now = Date.now();
    const id = recordId(name, duration);
    const entry = normalizeEntry({ id, name, players, coins, puzzles, duration, createdAt: now });
    if (!entry) throw new Error('A nickname is required');
    setLastName(entry.name);

    // Same player, same time setting: keep whichever score is higher.
    const existing = entries.find((e) => e.id === id);
    if (existing && existing.coins >= entry.coins) {
      return { entry: existing, rank: rankOf(id, duration), improved: false };
    }
    if (currentMode === 'shared') await sharedBackend.add(entry);
    else await localBackend.add(entry);
    return { entry, rank: rankOf(id, duration), improved: true };
  }

  function clear() {
    return currentMode === 'shared' ? sharedBackend.clear() : localBackend.clear();
  }

  function getLastName() {
    return sanitizeName(local.get(LAST_NAME_KEY));
  }

  function setLastName(name) {
    const clean = sanitizeName(name);
    if (clean) local.set(LAST_NAME_KEY, clean);
  }

  const Leaderboard = {
    MAX_NAME_LENGTH,
    ready,
    mode: () => currentMode,
    subscribe,
    submit,
    add: submit,
    isNameTaken,
    nameKey,
    getAll,
    getTop,
    getBest,
    rankFor,
    count,
    clear,
    sanitizeName,
    getLastName,
    setLastName,
    plays: Plays
  };

  root.Leaderboard = Leaderboard;
  if (typeof module !== 'undefined' && module.exports) module.exports = Leaderboard;
})(typeof window !== 'undefined' ? window : globalThis);
