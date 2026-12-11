/* =========================================================
   Language switch: Thai (default) and English.
   - Static text in index.html uses data-i18n="key" (textContent),
     data-i18n-html="key" (our own fixed markup only, never player text),
     data-i18n-placeholder / data-i18n-aria-label / data-i18n-alt.
   - Dynamic text goes through I18N.text(el, key, vars). The element is
     remembered, so switching language rewrites it, unless other code has
     changed its text since. A var may be a function, so translated parts
     (e.g. a board name) are worked out again in the new language.
   - I18N.t(key, vars) just returns the string.
   - The choice is kept in localStorage (own key for the swap edition).
   ========================================================= */
(function (root) {
  'use strict';

  const STRINGS = {
    th: {
      'lang.aria': 'ภาษา',
      'intro.skip': 'แตะเพื่อข้าม',
      'start.aria': 'ลงชื่อทีม',
      'sys.tag': 'แจ้งเตือน',
      'team.title': 'กรุณาใส่ชื่อทีม',
      'team.label': 'ชื่อทีม',
      'team.hint': 'ไม่เกิน 12 ตัวอักษร ชื่อทีมแต่ละชื่อใช้ได้เพียงครั้งเดียว',
      'team.empty': 'พิมพ์ชื่อทีมก่อน',
      'team.taken': '"{name}" มีอยู่ในกระดานคะแนนแล้ว กรุณาเลือกชื่อทีมอื่น',
      'team.ok': 'ใช้ชื่อทีม {name} ได้',
      'btn.leaderboard': 'กระดานคะแนน',
      'btn.confirm': 'ยืนยัน',
      'btn.back': 'ย้อนกลับ',
      'btn.start': 'เริ่ม',
      'btn.menu': 'เมนู',
      'btn.cancel': 'ยกเลิก',
      'btn.restart': 'เริ่มใหม่',
      'btn.quit': 'ออก',
      'btn.playAgain': 'เล่นอีกครั้ง',
      'btn.newTeam': 'ทีมใหม่',
      'players.title': 'กรุณาใส่ชื่อผู้เล่น',
      'players.team': 'ทีม',
      'players.rule': '· ผู้เล่น 1 ถึง 6 คน',
      'players.slot': 'ผู้เล่น {n}',
      'players.hint': 'ใส่ชื่อผู้เล่นอย่างน้อย 1 คน',
      'players.need': 'กรุณาใส่ชื่อผู้เล่นอย่างน้อย 1 คน',
      'players.ready': 'ผู้เล่นพร้อม {n} จาก {max} คน',
      'players.ready1': 'ผู้เล่นพร้อม {n} จาก {max} คน',
      'quest': 'เรียงการ์ด 6 ใบจากน้อยไปมาก เวลา <strong>1 นาที</strong> ผ่านแต่ละด่านได้ <strong>100 เหรียญ</strong>',
      'best.label': 'สถิติที่ต้องล้ม: {coins} เหรียญ โดยทีม {name}',
      'game.title': 'Avengers: <span>ภารกิจเรียงตัวเลข</span>',
      'live': 'สด',
      'lb.tabsAria': 'แสดงสถิติของ',
      'lb.puzzle': '{n} ด่าน',
      'lb.puzzles': '{n} ด่าน',
      'lb.new': 'ใหม่',
      'lb.empty': 'ยังไม่มีสถิติสำหรับ {duration} เล่นให้จบเกมเพื่อขึ้นกระดาน',
      'lb.noteShared': '10 อันดับแรก · อัปเดตสดกับผู้เล่นทุกคน',
      'lb.noteLocal': '10 อันดับแรก · อัปเดตสดบนเครื่องนี้',
      'mod.open': 'บันทึกผู้ดูแล',
      'mod.unlockLabel': 'สำหรับผู้ดูแลเท่านั้น ใส่รหัสผ่านเพื่อดูทุกทีมที่เล่นแล้ว',
      'mod.openBtn': 'เปิดบันทึก',
      'pw.placeholder': 'รหัสผ่าน',
      'pw.wrong': 'รหัสผ่านไม่ถูกต้อง',
      'pw.wrongDel': 'รหัสผ่านไม่ถูกต้อง ไม่มีอะไรถูกลบ',
      'pw.empty': 'พิมพ์รหัสผ่านก่อน',
      'clear.btn': 'ล้างสถิติทั้งหมด',
      'clear.question': 'ใส่รหัสผ่านเพื่อลบสถิติทั้งหมด',
      'clear.qShared': 'ลบสถิติทั้งหมดของผู้เล่นทุกคนใช่ไหม',
      'clear.qLocal': 'ลบสถิติทั้งหมดบนเครื่องนี้ใช่ไหม',
      'clear.yes': 'ลบทั้งหมด',
      'clear.fail': 'ล้างสถิติที่แชร์ไม่ได้ เฉพาะผู้ที่แก้ไขกระดานนี้ได้เท่านั้นที่ล้างได้',
      'mod.gameTitle': 'สำหรับ<span>ผู้ดูแล</span>',
      'mod.title': 'บันทึกการเล่น',
      'mod.panelAria': 'ทุกเกมที่เล่นจบ',
      'mod.note': 'เรียงจากแรกสุดถึงล่าสุด',
      'mod.noteShared': 'เรียงจากแรกสุดถึงล่าสุด · แชร์สดกับทุกเครื่อง',
      'mod.noteLocal': 'เรียงจากแรกสุดถึงล่าสุด · เกมบนเครื่องนี้',
      'mod.clearBtn': 'ล้างบันทึกการเล่น',
      'mod.qShared': 'ลบบันทึกการเล่นของทุกเครื่องใช่ไหม',
      'mod.qLocal': 'ลบบันทึกการเล่นบนเครื่องนี้ใช่ไหม',
      'mod.clearYes': 'ลบบันทึก',
      'mod.clearFail': 'ล้างบันทึกการเล่นที่แชร์ไม่ได้ เฉพาะผู้ที่แก้ไขกระดานนี้ได้เท่านั้นที่ล้างได้',
      'mod.finished': 'จบเมื่อ {when}',
      'mod.played': 'เล่น {clock}',
      'mod.loading': 'กำลังโหลดบันทึกการเล่น…',
      'mod.empty': 'ยังไม่มีเกมที่เล่นจบ ทุกเกมที่เล่นจนจบจะแสดงที่นี่',
      'mod.games': '{n} เกม',
      'mod.games1': '{n} เกม',
      'mod.teams': '{n} ทีม',
      'mod.teams1': '{n} ทีม',
      'game.aria': 'เกม',
      'hud.puzzle': 'ด่าน',
      'hud.time': 'เวลาที่เหลือ',
      'hud.coins': 'เหรียญ',
      'hud.timeAria': 'เวลาที่เหลือ',
      'hud.team': 'ทีม:',
      'hud.solved': 'ผ่านแล้ว:',
      'hud.lockedAria': 'การ์ดที่อยู่ถูกตำแหน่ง',
      'hud.locked': 'ถูกตำแหน่ง',
      'board.aria': 'การ์ดตัวเลข เรียงจากน้อยไปมาก',
      'scale.min': 'น้อยสุด',
      'scale.max': 'มากสุด',
      'card.aria': 'หมายเลข {n}',
      'card.role': 'การ์ดตัวเลขที่สลับได้',
      'card.seal': 'ผนึก',
      'card.ward': 'โล่',
      'card.rune': 'อักษร',
      'card.crest': 'ตรา',
      'card.sigil': 'ยันต์',
      'card.mark': 'รอย',
      'status.idle': 'แตะการ์ด 2 ใบเพื่อสลับ เรียงจากน้อยไปมาก',
      'status.warping': 'กำลังวาร์ป…',
      'status.round': 'ด่าน {n}: แตะการ์ด 2 ใบเพื่อสลับ เรียงจากน้อยไปมาก',
      'status.notYet': 'ยังเรียงไม่ถูก การ์ดถูกตำแหน่ง {placed} จาก {total} ใบ เรียงต่อเลย!',
      'status.solved': 'ผ่านด่าน {n}! +{coins} เหรียญ',
      'status.timeUp': 'หมดเวลา! คุณได้ {coins} เหรียญ',
      'status.selected': 'เลือก {n} แล้ว แตะการ์ดอีกใบเพื่อสลับ หรือแตะใบเดิมเพื่อยกเลิก',
      'status.deselected': 'ยกเลิกการเลือกแล้ว แตะการ์ดเพื่อเลือก',
      'footer': 'เกมฝึกที่แฟนคลับทำขึ้น โลโก้และภาพตอนจบจัดทำโดยทีมผู้จัดงาน ไม่ได้ใช้โปสเตอร์ภาพยนตร์อย่างเป็นทางการ',
      'finale.caption': 'หมดเวลา',
      'finale.hint': 'แตะเพื่อดูคะแนน',
      'results.eyebrow': 'รายงานภารกิจ',
      'results.title': 'ภารกิจสำเร็จ',
      'results.coinsLabel': 'เหรียญที่ได้',
      'results.puzzles': 'ด่านที่ผ่าน',
      'results.time': 'เวลาภารกิจ',
      'results.pace': 'ความเร็ว',
      'results.paceValue': '{n}/นาที',
      'results.top5': '5 อันดับแรก',
      'results.top5Board': '5 อันดับแรก · {board}',
      'results.team': 'ทีม {team} · {players}',
      'results.teamOnly': 'ทีม {team}',
      'results.saving': 'กำลังบันทึก {coins} เหรียญให้ทีม {team}…',
      'results.noScore': 'ผ่านอย่างน้อย 1 ด่านเพื่อขึ้นกระดานคะแนน',
      'save.stands': 'สถิติดีที่สุดของ {name} ที่ {coins} เหรียญบน{board}ยังคงอยู่',
      'save.savedRank': 'บันทึกแล้ว! {name} อยู่อันดับ {rank} บน{board}',
      'save.rank': '{name} อยู่อันดับ {rank} บน{board}',
      'save.saved': 'บันทึกแล้ว {name}!',
      'save.fail': 'บันทึกคะแนนไม่ได้ กรุณาตรวจสอบการเชื่อมต่อ',
      'verdict.legend.eyebrow': 'รายงานภารกิจ · ระดับตำนาน',
      'verdict.legend.title': 'ยอดนักเรียงเลขแห่งโลก',
      'verdict.legend.message': 'ไม่มีใครหยุดได้ ทั้งทีมต้องจดความเร็วของคุณไว้เป็นตัวอย่าง',
      'verdict.victory.eyebrow': 'รายงานภารกิจ · ชัยชนะ',
      'verdict.victory.title': 'ชนะแล้ว! ตัวเลขรวมพลครบ',
      'verdict.victory.message': 'เรียบร้อย รวดเร็ว แม่นยำ เมืองปลอดภัยเพราะคุณ',
      'verdict.failed.eyebrow': 'รายงานภารกิจ · ภารกิจล้มเหลว',
      'verdict.failed.title': 'ภารกิจล้มเหลว',
      'verdict.failed.message': 'คุณสู้เต็มที่ แต่รอบนี้เวลาชนะไป ใส่ชุดเกราะแล้วลองใหม่อีกครั้ง',
      'verdict.zero.eyebrow': 'รายงานภารกิจ · ภารกิจล้มเหลว',
      'verdict.zero.title': 'ภารกิจล้มเหลว',
      'verdict.zero.message': 'ยังไม่ผ่านสักด่านก่อนหมดเวลา ฮีโร่ทุกคนมีจุดเริ่มต้น ลุยอีกครั้ง!',
      'fmt.minutes': '{n} นาที',
      'fmt.seconds': '{n} วินาที',
      'fmt.shortMin': '{n} นาที',
      'fmt.shortSec': '{n} วิ',
      'fmt.boardMin': 'กระดาน {n} นาที',
      'fmt.boardSec': 'กระดาน {n} วินาที',
      'ago.now': 'เมื่อสักครู่',
      'ago.min': '{m} นาทีที่แล้ว',
      'ago.hm': '{h} ชม. {m} นาทีที่แล้ว',
      'ago.h': '{h} ชม. ที่แล้ว',
      'ago.day': '{d} วันที่แล้ว',
      'ago.days': '{d} วันที่แล้ว'
    },
    en: {
      'lang.aria': 'Language',
      'intro.skip': 'Tap to skip',
      'start.aria': 'Team sign-in',
      'sys.tag': 'Notification',
      'team.title': 'Please Enter Team Name',
      'team.label': 'Team name',
      'team.hint': 'Up to 12 characters. Each team name can be used only once.',
      'team.empty': 'Type your team name first.',
      'team.taken': '"{name}" is already on the leaderboard. Pick a different team name.',
      'team.ok': 'Team {name} is available.',
      'btn.leaderboard': 'Leaderboard',
      'btn.confirm': 'Confirm',
      'btn.back': 'Back',
      'btn.start': 'Start',
      'btn.menu': 'Menu',
      'btn.cancel': 'Cancel',
      'btn.restart': 'Restart',
      'btn.quit': 'Quit',
      'btn.playAgain': 'Play Again',
      'btn.newTeam': 'New team',
      'players.title': "Please Enter Players' Names",
      'players.team': 'Team',
      'players.rule': '· up to 6 players, at least 1',
      'players.slot': 'Player {n}',
      'players.hint': 'Fill in at least one player.',
      'players.need': 'Enter at least one player name.',
      'players.ready': '{n} of {max} players ready.',
      'players.ready1': '{n} of {max} player ready.',
      'quest': 'Sort 6 cards from smallest to largest. <strong>1 minute</strong>, <strong>100 coins</strong> per puzzle solved.',
      'best.label': 'Record to beat: {coins} coins by {name}',
      'game.title': 'Avengers: <span>Number Sorting Challenge</span>',
      'live': 'Live',
      'lb.tabsAria': 'Show records for',
      'lb.puzzle': '{n} puzzle',
      'lb.puzzles': '{n} puzzles',
      'lb.new': 'NEW',
      'lb.empty': 'No records for {duration} yet. Finish a game to get on the board.',
      'lb.noteShared': 'Top 10 · shared live with every player',
      'lb.noteLocal': 'Top 10 · updates live on this device',
      'mod.open': 'Moderator log',
      'mod.unlockLabel': 'Moderators only. Enter the password to see every team that has played.',
      'mod.openBtn': 'Open log',
      'pw.placeholder': 'Password',
      'pw.wrong': 'Wrong password.',
      'pw.wrongDel': 'Wrong password. Nothing was deleted.',
      'pw.empty': 'Type the password first.',
      'clear.btn': 'Clear all records',
      'clear.question': 'Enter the password to delete every record.',
      'clear.qShared': 'Delete every record for every player?',
      'clear.qLocal': 'Delete every record on this device?',
      'clear.yes': 'Delete all',
      'clear.fail': 'Could not clear the shared records. Only people who can edit this board can clear it.',
      'mod.gameTitle': 'Moderators <span>only</span>',
      'mod.title': 'Play log',
      'mod.panelAria': 'Every finished game',
      'mod.note': 'First to latest',
      'mod.noteShared': 'First to latest · shared live with every device',
      'mod.noteLocal': 'First to latest · games on this device',
      'mod.clearBtn': 'Clear play log',
      'mod.qShared': 'Delete the play log for every device?',
      'mod.qLocal': 'Delete the play log on this device?',
      'mod.clearYes': 'Delete log',
      'mod.clearFail': 'Could not clear the shared play log. Only people who can edit this board can clear it.',
      'mod.finished': 'Finished {when}',
      'mod.played': 'played {clock}',
      'mod.loading': 'Loading the play log…',
      'mod.empty': 'No finished games yet. Every game that runs to the end shows up here.',
      'mod.games': '{n} games',
      'mod.games1': '{n} game',
      'mod.teams': '{n} teams',
      'mod.teams1': '{n} team',
      'game.aria': 'Game',
      'hud.puzzle': 'Puzzle',
      'hud.time': 'Time left',
      'hud.coins': 'Coins',
      'hud.timeAria': 'Time remaining',
      'hud.team': 'Team:',
      'hud.solved': 'Solved:',
      'hud.lockedAria': 'Cards in correct position',
      'hud.locked': 'Locked in',
      'board.aria': 'Number cards, sort from smallest to largest',
      'scale.min': 'Smallest',
      'scale.max': 'Largest',
      'card.aria': 'Number {n}',
      'card.role': 'swappable number card',
      'card.seal': 'Seal',
      'card.ward': 'Ward',
      'card.rune': 'Rune',
      'card.crest': 'Crest',
      'card.sigil': 'Sigil',
      'card.mark': 'Mark',
      'status.idle': 'Tap two cards to swap them, smallest to largest.',
      'status.warping': 'Warping in…',
      'status.round': 'Puzzle {n}: tap two cards to swap them, smallest to largest.',
      'status.notYet': 'Not in order yet. {placed} of {total} cards locked in. Keep sorting!',
      'status.solved': 'Puzzle {n} solved! +{coins} coins',
      'status.timeUp': "Time's up! You earned {coins} coins.",
      'status.selected': '{n} selected. Tap another card to swap them, or tap it again to cancel.',
      'status.deselected': 'Card deselected. Tap a card to pick it.',
      'footer': 'Fan-made practice game. Logo and finale artwork supplied by the event team; no official film posters are used.',
      'finale.caption': "Time's up",
      'finale.hint': 'Tap to see your score',
      'results.eyebrow': 'Mission report',
      'results.title': 'Mission complete',
      'results.coinsLabel': 'coins earned',
      'results.puzzles': 'Puzzles solved',
      'results.time': 'Mission time',
      'results.pace': 'Pace',
      'results.paceValue': '{n}/min',
      'results.top5': 'Top 5',
      'results.top5Board': 'Top 5 · {board}',
      'results.team': 'Team {team} · {players}',
      'results.teamOnly': 'Team {team}',
      'results.saving': 'Saving {coins} coins for {team}…',
      'results.noScore': 'Solve at least one puzzle to get on the leaderboard.',
      'save.stands': "{name}'s best of {coins} coins on the {board} still stands.",
      'save.savedRank': 'Saved! {name} is #{rank} on the {board}.',
      'save.rank': '{name} is #{rank} on the {board}.',
      'save.saved': 'Saved, {name}!',
      'save.fail': 'Could not save your score. Check your connection.',
      'verdict.legend.eyebrow': 'Mission report · Legendary',
      'verdict.legend.title': "Earth's mightiest sorter",
      'verdict.legend.message': 'Unstoppable. The whole team is taking notes on your speed.',
      'verdict.victory.eyebrow': 'Mission report · Victory',
      'verdict.victory.title': 'Victory! Numbers assembled',
      'verdict.victory.message': 'Clean, fast and precise. The city is safe thanks to you.',
      'verdict.failed.eyebrow': 'Mission report · Mission failed',
      'verdict.failed.title': 'Mission failed',
      'verdict.failed.message': 'You held the line, but the clock won this time. Suit up and try again.',
      'verdict.zero.eyebrow': 'Mission report · Mission failed',
      'verdict.zero.title': 'Mission failed',
      'verdict.zero.message': 'No rounds cleared before time ran out. Every hero has an origin story. Go again!',
      'fmt.minutes': '{n} minutes',
      'fmt.seconds': '{n} seconds',
      'fmt.shortMin': '{n} min',
      'fmt.shortSec': '{n}s',
      'fmt.boardMin': '{n}-minute board',
      'fmt.boardSec': '{n}-second board',
      'ago.now': 'just now',
      'ago.min': '{m} min ago',
      'ago.hm': '{h} h {m} min ago',
      'ago.h': '{h} h ago',
      'ago.day': '{d} day ago',
      'ago.days': '{d} days ago'
    }
  };

  const LANGS = ['th', 'en'];
  const DEFAULT_LANG = 'th';
  const LANG_KEY = 'avengers-sorting-swap-lang-v1';
  const LOCALES = { th: 'th-TH', en: 'en-GB' };
  const GLITCH_MS = 480;           // keep in step with the .is-lang-glitch animations in style.css

  function readSaved() {
    try {
      const saved = root.localStorage && root.localStorage.getItem(LANG_KEY);
      return LANGS.includes(saved) ? saved : DEFAULT_LANG;
    } catch (e) { return DEFAULT_LANG; }
  }

  let lang = typeof document === 'undefined' ? 'en' : readSaved();
  const bound = new Set();      // elements filled by I18N.text
  const listeners = [];

  function t(key, vars) {
    const table = STRINGS[lang] || STRINGS.en;
    const template = table[key] ?? STRINGS.en[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name) => {
      if (!(name in vars)) return match;
      const v = vars[name];
      return String(typeof v === 'function' ? v() : v);
    });
  }

  /** Sets an element's text from a key and remembers it for the next language switch. */
  function text(el, key, vars) {
    if (!el) return;
    const value = t(key, vars);
    el.textContent = value;
    el.__i18n = { key, vars, value };
    bound.add(el);
  }

  /** Translates every data-i18n* attribute under `scope`. */
  function apply(scope) {
    const rootEl = scope || document;
    rootEl.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n, readVars(el)); });
    rootEl.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); }); // our own fixed markup only
    rootEl.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    rootEl.querySelectorAll('[data-i18n-aria-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
    rootEl.querySelectorAll('[data-i18n-alt]').forEach((el) => { el.alt = t(el.dataset.i18nAlt); });
  }

  function readVars(el) {
    return el.dataset.i18nN ? { n: el.dataset.i18nN } : null;
  }

  /** Rewrites remembered dynamic text, skipping any element whose text was changed since. */
  function refreshBound() {
    bound.forEach((el) => {
      const info = el.__i18n;
      if (!info || !el.isConnected || el.textContent !== info.value) { bound.delete(el); return; }
      const value = t(info.key, info.vars);
      el.textContent = value;
      info.value = value;
    });
  }

  function renderToggle() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang-choice]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.langChoice === lang));
    });
  }

  /** Short RGB-split glitch over the page while the words change (skipped with reduced motion). */
  let glitchTimer = null;
  function glitch() {
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let layer = document.getElementById('langGlitch');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'langGlitch';
      layer.className = 'lang-glitch';
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = '<i></i><i></i><i></i>';
      document.body.appendChild(layer);
    }
    const body = document.body;
    body.classList.remove('is-lang-glitch');
    void body.offsetWidth; // restart the animation on quick double switches
    body.classList.add('is-lang-glitch');
    clearTimeout(glitchTimer);
    glitchTimer = setTimeout(() => body.classList.remove('is-lang-glitch'), GLITCH_MS);
  }

  function set(next) {
    if (!LANGS.includes(next) || next === lang) return;
    lang = next;
    try { if (root.localStorage) root.localStorage.setItem(LANG_KEY, lang); } catch (e) { /* this visit only */ }
    renderToggle();
    glitch();
    apply();
    refreshBound();
    listeners.forEach((fn) => { try { fn(lang); } catch (e) { /* one view failing must not stop the others */ } });
  }

  function init() {
    renderToggle();
    apply();
    document.querySelectorAll('[data-lang-choice]').forEach((btn) => {
      btn.addEventListener('click', () => set(btn.dataset.langChoice));
    });
  }

  const I18N = {
    t,
    text,
    set,
    apply,
    get lang() { return lang; },
    get locale() { return LOCALES[lang]; },
    onChange(fn) { listeners.push(fn); },
    init
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = I18N;
  root.I18N = I18N;
})(typeof window !== 'undefined' ? window : globalThis);
