// Lantern Tavern Duel — engine + wiring. A complete original card duel against three
// tavern opponents (Pip / Madame Miso / General Ginger): energy that grows each round,
// 5-card hands, four suits, shields, steals, kindled attacks, burn/chill/cleanse status
// effects, an opening hand swap, a 3-card combo bonus, a card gallery, and a persistent
// win/loss record with achievements. Click or press 1-8, Enter ends turn.
import { POOL, SUITS, OPPONENTS, buildDeck } from './cards.js';
import { planTurn, taunt } from './ai.js';
import { cardHTML, cardBackHTML, catSVG, hearts, energyOrbs, statusBadges } from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || (Date.now() % 100000));
const shot = params.get('shot');
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry(seed);

const $ = id => document.getElementById(id);

// --- persistent record + achievements (localStorage, best-effort) ---
const STATS_KEY = 'lantern-tavern-duel-stats-v1';
const ACHIEVEMENTS = [
  { id: 'firstWin', name: 'First Lantern', desc: 'Win your first duel' },
  { id: 'combo',    name: 'Triple Toast',  desc: 'Land a 3-card combo' },
  { id: 'streak3',  name: 'Hot Streak',    desc: 'Win 3 duels in a row' },
  { id: 'hardWin',  name: 'General Toppled', desc: 'Beat General Ginger on Hard' },
];
function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) return { wins: 0, losses: 0, streak: 0, bestStreak: 0, achievements: {},
                      ...JSON.parse(raw) };
  } catch { /* private mode / file:// — record just won't persist */ }
  return { wins: 0, losses: 0, streak: 0, bestStreak: 0, achievements: {} };
}
let stats = loadStats();
let statsOverride = null; // screenshot states stage a record without persisting it
const shownStats = () => statsOverride || stats;
function saveStats() {
  if (shot) return; // screenshot states never touch the real record
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch { /* best-effort */ }
}
function unlock(id) {
  if (shot) return false; // staged states must not unlock real achievements
  if (stats.achievements[id]) return false;
  stats.achievements[id] = true; saveStats();
  const a = ACHIEVEMENTS.find(x => x.id === id);
  toast(`★ Achievement: ${a.name} — ${a.desc}`);
  return true;
}
let toastTimer = null;
function toast(msg) {
  const el = $('toast'); if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function recordLine() {
  const s = shownStats();
  const got = ACHIEVEMENTS.filter(a => s.achievements[a.id]).length;
  return `Record <b>${s.wins}W – ${s.losses}L</b> · streak <b>${s.streak}</b>` +
    ` · best streak <b>${s.bestStreak}</b> · achievements <b>${got}/${ACHIEVEMENTS.length}</b>`;
}

let selectedOpponent = OPPONENTS[1]; // Madame Miso, Normal
let muted = false;
let gameSeq = 0; // invalidates async foe turns after a restart
let endTimer = null; // pending end-panel timer, cleared/guarded on restart
// chill: pending energy penalty. chillDrained: how much energy it actually
// took at this turn's start — kept during the victim's turn so a cleanse
// played that turn can refund it (see startTurn / playCard).
const fresh = (name, maxHp = 30, shield = 0) => ({ name, hp: maxHp, maxHp, shield,
  energy: 3, cap: 3, kindle: 0, burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
  hand: [], deck: buildDeck(rng), discard: [], playedThisTurn: 0 });
let S;
function newGame(opponent = selectedOpponent) {
  selectedOpponent = opponent;
  gameSeq++;
  clearTimeout(endTimer); endTimer = null; // no end panel from the last duel
  S = { player: fresh('You'), foe: fresh(opponent.name, opponent.hp, opponent.shield),
        opponent, round: 1, turn: 'player', over: false, busy: false, log: [],
        lastPlayed: [], selected: 0, canSwap: true, recorded: false, newAchievements: [] };
  for (let i = 0; i < 5; i++) { draw(S.player); draw(S.foe); }
  $('bubble').textContent = { easy: 'Hi hi! Wanna play? I brought snacks!',
    normal: 'Care for another round?',
    hard: 'State your business, stray.' }[opponent.id];
  log(`The lanterns are lit. ${opponent.name} (${opponent.difficulty}) deals the first hand.`);
  log('Your turn — click a glowing card, press 1–5, or Swap hand (S) once.');
}
function draw(p, n = 1) {
  for (let i = 0; i < n; i++) {
    if (!p.deck.length) { p.deck = p.discard.splice(0); // reshuffle the discard pile
      for (let k = p.deck.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1));
        [p.deck[k], p.deck[j]] = [p.deck[j], p.deck[k]]; } }
    if (p.deck.length && p.hand.length < 8) p.hand.push(p.deck.pop());
  }
}
function log(msg) { S.log.push(msg); if (S.log.length > 4) S.log.shift(); }

// --- sound: tiny WebAudio plucks, no assets ---
let AC = null;
function tone(freq, dur = 0.14, type = 'triangle', gain = 0.12, when = 0) {
  if (muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur);
  } catch { /* audio is a garnish */ }
}
const sfx = {
  play: () => { tone(660, .12); tone(990, .16, 'triangle', .1, .07); },
  hit:  () => { tone(160, .22, 'sawtooth', .14); tone(90, .3, 'square', .08, .03); },
  heal: () => { tone(523, .16); tone(784, .22, 'triangle', .1, .1); },
  shield: () => tone(440, .2, 'sine', .14),
  win:  () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'triangle', .13, i * .14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .34, 'triangle', .12, i * .17)),
};

// --- resolving one card ---
function floater(who, text, color) {
  const row = $(who === 'foe' ? 'foe-row' : 'player-row');
  const el = document.createElement('div');
  el.className = 'floater'; el.textContent = text; el.style.color = color;
  el.style.left = '150px'; el.style.top = who === 'foe' ? '52px' : '-8px';
  row.appendChild(el); setTimeout(() => el.remove(), 1300);
  row.querySelector('.frame').classList.remove('shake');
  void row.offsetWidth; row.querySelector('.frame').classList.add('shake');
}
function hurt(target, who, amount) {
  const blocked = Math.min(target.shield, amount);
  target.shield -= blocked; target.hp -= amount - blocked;
  floater(who, blocked && amount - blocked === 0 ? `blocked ${blocked}` : `−${amount - blocked} ♥`,
          blocked && amount - blocked === 0 ? '#bfe3ff' : '#ff7d8d');
  if (amount - blocked > 0) sfx.hit(); else sfx.shield();
}
function playCard(who, card) {
  const me = S[who], foeWho = who === 'player' ? 'foe' : 'player', foe = S[foeWho];
  me.hand = me.hand.filter(c => c.uid !== card.uid);
  me.energy -= card.cost; me.discard.push(card); me.playedThisTurn++;
  if (who === 'player') S.canSwap = false; // the opening swap is before any play
  S.lastPlayed = [...S.lastPlayed.slice(-2), { card, who }];
  sfx.play();
  const bits = [];
  for (const [kind, n, extra] of card.fx) {
    if (kind === 'dmg') { const total = n + me.kindle;
      if (me.kindle) bits.push(`kindled +${me.kindle}`); me.kindle = 0;
      hurt(foe, foeWho, total); bits.push(`${total} damage`); }
    if (kind === 'steal') { hurt(foe, foeWho, n); me.hp = Math.min(me.maxHp, me.hp + n);
      floater(who, `+${n} ♥`, '#8df0b0'); bits.push(`steals ${n} life`); }
    if (kind === 'heal') { const got = Math.min(n, me.maxHp - me.hp); me.hp += got;
      floater(who, `+${got} ♥`, '#8df0b0'); sfx.heal(); bits.push(`heals ${got}`); }
    if (kind === 'shield') { me.shield += n; floater(who, `SHIELD +${n}`, '#bfe3ff');
      sfx.shield(); bits.push(`+${n} shield`); }
    if (kind === 'draw') { draw(me, n); bits.push(`draws ${n}`); }
    if (kind === 'energy') { me.energy += n; bits.push(`+${n} energy`); }
    if (kind === 'kindle') { me.kindle += n; bits.push(`next attack +${n}`); }
    if (kind === 'burn') { foe.burnDmg += n; foe.burnTurns = Math.max(foe.burnTurns, extra || 1);
      floater(foeWho, `BURN ${foe.burnDmg}×${foe.burnTurns}`, '#ff9d45'); sfx.hit();
      bits.push(`burn ${n} for ${extra || 1} turns`); }
    if (kind === 'chill') { foe.chill += n;
      floater(foeWho, `CHILL −${foe.chill}`, '#9db8ff'); sfx.shield();
      bits.push(`chill ${n} (−${n} energy next turn)`); }
    if (kind === 'cleanse') {
      // Burn's first tick already landed at turn start; cleanse stops the
      // remaining ticks. Chill drained energy at turn start, so cleansing
      // during that same turn refunds exactly what was drained.
      const had = me.burnDmg > 0 || me.chill > 0;
      const refund = me.chillDrained || 0;
      me.burnDmg = 0; me.burnTurns = 0; me.chill = 0; me.chillDrained = 0;
      me.energy += refund;
      floater(who, had ? 'CLEANSED' : 'cleanse', '#8df0b0'); sfx.heal();
      bits.push(had ? `cleanses burn & chill${refund ? `, refunds ${refund} energy` : ''}`
                    : 'cleanses (nothing to clear)'); }
  }
  if (me.playedThisTurn === 3) { // tavern combo: third card in a turn stings
    hurt(foe, foeWho, 2); bits.push('COMBO +2 damage');
    if (who === 'player' && unlock('combo')) S.newAchievements.push('combo'); }
  log(`${me.name === 'You' ? 'You play' : me.name + ' plays'} ${card.name} — ${bits.join(', ')}.`);
  if (foe.hp <= 0) endGame(who);
  render(true);
}
// Returns false if burn finished this combatant at the start of their turn.
// The foe does not draw on round 1: the player didn't either, so both open
// with the 5 cards they were dealt (previously the foe got a free 6th card).
function startTurn(who, drawCard = true) {
  const me = S[who];
  S.turn = who;
  if (me.burnDmg > 0 && me.burnTurns > 0) { // burn ticks first, ignoring shield
    me.hp -= me.burnDmg; me.burnTurns--;
    floater(who, `BURN −${me.burnDmg} ♥`, '#ff9d45'); sfx.hit();
    log(`${me.name === 'You' ? 'You burn' : me.name + ' burns'} for ${me.burnDmg} (${me.burnTurns} turn${me.burnTurns === 1 ? '' : 's'} left).`);
    if (me.burnTurns <= 0) me.burnDmg = 0;
    if (me.hp <= 0) { endGame(who === 'player' ? 'foe' : 'player'); return false; }
  }
  // Safety net: a chill already drained on a previous turn was paid for
  // then; only chill stacked since (beyond the drained part) is still pending.
  if (me.chillDrained > 0) {
    me.chill = Math.max(0, me.chill - me.chillDrained);
    me.chillDrained = 0;
  }
  me.cap = Math.min(3 + S.round - 1, 8);
  // Chill drains now but stays on the victim for their whole turn, so a
  // cleanse played this turn can refund the drained energy. Any residue
  // expires when their turn ends (expireChill), never draining twice.
  me.chillDrained = Math.min(me.chill, me.cap);
  me.energy = me.cap - me.chillDrained;
  if (me.chill > 0) log(`${me.name === 'You' ? 'You are' : me.name + ' is'} chilled: −${me.chillDrained} energy this turn ` +
    `(${me.energy}/${me.cap}) — cleanse refunds it.`);
  me.playedThisTurn = 0; if (drawCard) draw(me, 1);
  if (who === 'player') log(`Round ${S.round} — your turn. Energy ${me.energy}, draw a card.`);
  return true;
}
// Chill lasts exactly one victim turn: whatever wasn't cleansed (and
// refunded) during that turn expires as the turn ends.
function expireChill(p) { p.chill = 0; p.chillDrained = 0; }
function swapHand() {
  if (S.over || S.busy || S.turn !== 'player' || !S.canSwap || S.round !== 1) return;
  S.canSwap = false;
  const n = S.player.hand.length;
  S.player.deck.push(...S.player.hand.splice(0)); // shuffle the old hand back in
  for (let k = S.player.deck.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [S.player.deck[k], S.player.deck[j]] = [S.player.deck[j], S.player.deck[k]];
  }
  draw(S.player, n);
  log(`You swap your opening hand — ${n} fresh cards.`);
  sfx.play(); render();
}
async function endPlayerTurn() {
  if (S.over || S.busy || S.turn !== 'player') return;
  const seq = gameSeq;
  S.canSwap = false;
  expireChill(S.player); // uncured chill from this turn does not carry over
  S.busy = true; render();
  $('bubble').textContent = taunt(S, rng);
  if (!startTurn('foe', S.round > 1)) { S.busy = false; render(); return; } // burn finished her
  log(`${S.foe.name} sips her tea, then strikes…`); render();
  await wait(400);
  if (seq !== gameSeq) return; // restarted mid-turn; the new game owns the table
  for (const uid of planTurn(S, 'foe', rng, S.opponent.id)) {
    if (S.over || seq !== gameSeq) break;
    const card = S.foe.hand.find(c => c.uid === uid);
    if (card && card.cost <= S.foe.energy) { playCard('foe', card); await wait(450); }
  }
  if (seq !== gameSeq) return;
  expireChill(S.foe); // her uncured chill expires with her turn
  if (!S.over) { S.round++; startTurn('player'); }
  S.busy = false; render();
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function endGame(winner) {
  if (S.over) return;
  S.over = true;
  // The loser leaves the table clean: no burn/chill/kindle badge on a corpse.
  const loser = S[winner === 'player' ? 'foe' : 'player'];
  loser.burnDmg = 0; loser.burnTurns = 0; loser.kindle = 0; expireChill(loser);
  const won = winner === 'player';
  log(won ? `${S.foe.name} bows. The tavern is yours tonight!`
          : `The lanterns dim… ${S.foe.name} wins.`);
  (won ? sfx.win : sfx.lose)();
  if (!S.recorded && !shot) { // persist the result exactly once per duel
    S.recorded = true;
    if (won) {
      stats.wins++; stats.streak++;
      stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
      if (unlock('firstWin')) S.newAchievements.push('firstWin');
      if (stats.streak >= 3 && unlock('streak3')) S.newAchievements.push('streak3');
      if (S.opponent.id === 'hard' && unlock('hardWin')) S.newAchievements.push('hardWin');
    } else { stats.losses++; stats.streak = 0; }
    saveStats();
  }
  render();
  // Guard by game sequence: pressing R inside the 900 ms window starts a
  // fresh duel that this stale panel must not freeze.
  const seq = gameSeq;
  clearTimeout(endTimer);
  endTimer = setTimeout(() => { if (seq === gameSeq && S.over) showEnd(won); },
                        shot ? 0 : 900);
}

// --- rendering the whole table ---
function render(animateLast = false) {
  $('foe-cat').innerHTML = catSVG('foe', S.opponent.id);
  $('player-cat').innerHTML = catSVG('player');
  $('foe-name').textContent = S.foe.name;
  $('foe-life').innerHTML = hearts(S.foe.hp, S.foe.shield, S.foe.maxHp);
  $('player-life').innerHTML = hearts(S.player.hp, S.player.shield, S.player.maxHp);
  $('foe-energy').innerHTML = energyOrbs(S.foe.energy, S.foe.cap);
  $('player-energy').innerHTML = energyOrbs(S.player.energy, S.player.cap);
  $('foe-status').innerHTML = statusBadges(S.foe);
  $('player-status').innerHTML = statusBadges(S.player);
  $('foe-deck').innerHTML = `${S.foe.name}'s deck <b>${S.foe.deck.length}</b> · discard <b>${S.foe.discard.length}</b>` +
    `<br>Your deck <b>${S.player.deck.length}</b> · discard <b>${S.player.discard.length}</b>`;
  // The foe's hand is always card backs — screenshots included.
  $('foe-hand').innerHTML = S.foe.hand.map(() => cardBackHTML('small')).join('');
  const myTurn = S.turn === 'player' && !S.busy && !S.over;
  $('player-hand').innerHTML = S.player.hand.map((c, i) => {
    const afford = c.cost <= S.player.energy;
    return cardHTML(c, { key: i + 1,
      cls: (myTurn && afford ? 'playable' : '') + (afford ? '' : ' unaffordable') +
           (i === S.selected && myTurn ? ' selected' : ''),
      attrs: `data-index="${i}"` });
  }).join('');
  $('played').innerHTML = S.lastPlayed.map((p, i) =>
    cardHTML(p.card, { cls: 'small' + (animateLast && i === S.lastPlayed.length - 1 ? ' played-anim' : ''),
      attrs: `style="transform:rotate(${(i - 1) * 4}deg)"` })).join('');
  $('turnbanner').textContent = S.over ? 'The duel is decided'
    : `Round ${S.round} · ${S.turn === 'player' ? 'Your turn — play cards, then End Turn' : `${S.foe.name}'s turn…`}`;
  $('log').innerHTML = S.log.map(m => `<div>${m}</div>`).join('');
  $('combo').textContent = S.player.playedThisTurn === 2 ? '◆ One more card = COMBO +2 damage!'
    : S.player.playedThisTurn >= 3 ? '◆ Combo landed!' : '';
  $('endturn').disabled = !myTurn;
  const swapBtn = $('swap');
  swapBtn.style.display = (S.canSwap && myTurn && S.round === 1) ? '' : 'none';
  document.querySelectorAll('#player-hand .card').forEach(el => {
    el.addEventListener('click', () => tryPlay(Number(el.dataset.index)));
    el.addEventListener('mouseenter', () => { S.selected = Number(el.dataset.index); });
  });
}
function tryPlay(i) {
  if (S.over || S.busy || S.turn !== 'player') return;
  const card = S.player.hand[i];
  if (!card) return;
  if (card.cost > S.player.energy) { log(`Not enough energy for ${card.name} (needs ${card.cost}).`); render(); return; }
  S.selected = Math.max(0, Math.min(i, S.player.hand.length - 2));
  playCard('player', card);
}
function overlay(html) { const o = $('overlay'); o.innerHTML = html; o.classList.add('show'); }
function hideOverlay() { $('overlay').classList.remove('show'); $('overlay').innerHTML = ''; }
function showcase() {
  const pick = ['cinder', 'frost', 'aurora'].map(id => POOL.find(c => c.id === id));
  return `<div class="showcase">${pick.map(c => cardHTML({ ...c, uid: c.id }, { cls: 'small' })).join('')}</div>`;
}
function achievementChips() {
  const s = shownStats();
  return `<div class="achievements">${ACHIEVEMENTS.map(a =>
    `<span class="ach-chip${s.achievements[a.id] ? ' got' : ''}${S.newAchievements.includes(a.id) ? ' new' : ''}"
      title="${a.desc}">${s.achievements[a.id] ? '★' : '☆'} ${a.name}</span>`).join('')}</div>`;
}
let overlayMode = null; // 'title' | 'gallery' | 'end' | null
function showTitle() {
  overlayMode = 'title';
  overlay(`<div class="panel title-panel">
    <h1>Lantern Tavern Duel</h1>
    <h2>A moonlit card duel — choose your opponent</h2>
    <div class="opponents">${OPPONENTS.map((o, i) => `
      <button class="opponent${o.id === selectedOpponent.id ? ' selected' : ''}" data-opponent="${o.id}"
        aria-pressed="${o.id === selectedOpponent.id}">
        <span class="frame" style="display:block">${catSVG('foe', o.id)}</span>
        <div class="oname">${o.name}</div>
        <div class="odiff ${o.id}">${o.difficulty}</div>
        <div class="oblurb">${o.blurb}</div>
        <div class="okey">press ${i + 1}</div>
      </button>`).join('')}</div>
    <p>You start at <b>♥ 30 life</b>; energy grows each round (3 → 8). Play <b>3 cards in one
       turn</b> for a combo sting. New tricks: <b>burn</b> ticks at turn start, <b>chill</b>
       drains next turn's energy, <b>cleanse</b> stops later burn ticks and refunds the chill.</p>
    <div class="record">${recordLine()}</div>
    ${achievementChips()}
    <div class="title-actions">
      <button class="btn big" id="start">▶ &nbsp;Start vs ${selectedOpponent.name}</button>
      <button class="btn ghost" id="gallery-btn">▦ Card gallery (${POOL.length})</button>
    </div>
    <div class="keys"><b>1–3</b> choose opponent · <b>←/→</b> browse · <b>Enter</b> start ·
      <b>G</b> gallery (also in duel)<br>
      in duel: <b>1–8</b> play card · <b>S</b> swap hand · <b>Enter</b> end turn ·
      <b>M</b> sound · <b>R</b> new duel</div>
  </div>`);
  document.querySelectorAll('.opponent').forEach(el =>
    el.addEventListener('click', () => selectOpponent(el.dataset.opponent)));
  $('start').addEventListener('click', startDuel);
  $('gallery-btn').addEventListener('click', showGallery);
}
function selectOpponent(id) {
  const o = OPPONENTS.find(x => x.id === id);
  if (!o || o.id === selectedOpponent.id) { if (o) showTitle(); return; }
  newGame(o); render(); showTitle(); tone(660, .1);
}
function startDuel() {
  overlayMode = null; hideOverlay(); tone(784, .18); render();
}
let galleryReturn = 'title'; // 'title' | 'duel' — where closing the gallery lands
function showGallery(from = 'title') {
  galleryReturn = from;
  overlayMode = 'gallery';
  const groups = Object.entries(SUITS).map(([key, s]) => {
    const cards = POOL.filter(c => c.suit === key);
    return `<div class="gallery-suit" style="color:${s.color}">${s.glyph} ${s.name} · ${cards.length} cards</div>
      <div class="gallery-grid">${cards.map(c =>
        cardHTML({ ...c, uid: 'gallery-' + c.id }, { cls: 'small' })).join('')}</div>`;
  }).join('');
  overlay(`<div class="panel gallery-panel">
    <h1>Card Gallery</h1>
    <h2 style="text-align:center">All ${POOL.length} cards of the tavern — burn ticks at turn start
      (ignoring shield; the first tick always lands, cleanse stops the rest), chill drains
      next turn's energy (cleanse that turn refunds it), cleanse removes both.</h2>
    <div class="gallery-scroll">${groups}</div>
    <div class="title-actions"><button class="btn big" id="gallery-close">← Back to ${galleryReturn === 'duel' ? 'duel' : 'title'}</button></div>
    <div class="keys" style="text-align:center">Press <b>Esc</b> or <b>G</b> to close · scroll for every suit</div>
  </div>`);
  $('gallery-close').addEventListener('click', closeGallery);
}
function closeGallery() {
  if (galleryReturn === 'duel') { overlayMode = null; hideOverlay(); render(); }
  else showTitle();
}
function showEnd(won) {
  overlayMode = 'end';
  overlay(`<div class="panel">
    <h1>${won ? '🏮 You Win!' : `☾ ${S.foe.name} Wins`}</h1>
    <h2>${won ? 'The tavern erupts — free mackerel for the Lantern Cat!' :
                'She pours you a consoling tea. “Another round, dear?”'}</h2>
    ${showcase()}
    <p>Vs <b>${S.foe.name}</b> (${S.opponent.difficulty}) · final life — You
       <b>♥ ${Math.max(0, S.player.hp)}</b> · ${S.foe.name} <b>♥ ${Math.max(0, S.foe.hp)}</b>
       · decided in round <b>${S.round}</b>.</p>
    <div class="record">${recordLine()}</div>
    ${achievementChips()}
    ${S.newAchievements.length ? `<p style="color:#ffd94d">★ New achievement${S.newAchievements.length > 1 ? 's' : ''} unlocked!</p>` : ''}
    <div class="title-actions">
      <button class="btn big" id="again">↻ &nbsp;Rematch</button>
      <button class="btn ghost" id="change-opponent">Choose opponent</button>
    </div>
    <div class="keys">Press <b>R</b> or click Rematch for a fresh shuffle</div>
  </div>`);
  $('again').addEventListener('click', restart);
  $('change-opponent').addEventListener('click', () => { newGame(); render(); showTitle(); });
}
function restart() {
  newGame(); overlayMode = null; hideOverlay(); render();
}

// --- input ---
$('endturn').addEventListener('click', endPlayerTurn);
$('restart').addEventListener('click', restart);
$('mute').addEventListener('click', toggleMute);
$('swap').addEventListener('click', swapHand);
function toggleMute() { muted = !muted; $('mute').textContent = muted ? '♪ Sound off' : '♪ Sound on'; }
document.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (overlayMode === 'gallery') {
    if (e.key === 'Escape' || key === 'g') closeGallery();
    return;
  }
  if (overlayMode === 'title') {
    if (e.key >= '1' && e.key <= '3') selectOpponent(OPPONENTS[Number(e.key) - 1].id);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const i = OPPONENTS.findIndex(o => o.id === selectedOpponent.id);
      const next = (i + (e.key === 'ArrowRight' ? 1 : OPPONENTS.length - 1)) % OPPONENTS.length;
      selectOpponent(OPPONENTS[next].id);
    }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startDuel(); }
    else if (key === 'g') showGallery();
    else if (key === 'm') toggleMute();
    return;
  }
  if (overlayMode === 'end') {
    if (e.key === 'Enter' || e.key === ' ' || key === 'r') { e.preventDefault(); restart(); }
    else if (key === 'm') toggleMute();
    return;
  }
  if (e.key >= '1' && e.key <= '8') { S.selected = Number(e.key) - 1; tryPlay(S.selected); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); endPlayerTurn(); }
  else if (e.key === 'ArrowRight') { S.selected = Math.min(S.selected + 1, S.player.hand.length - 1); render(); }
  else if (e.key === 'ArrowLeft') { S.selected = Math.max(S.selected - 1, 0); render(); }
  else if (key === 's') swapHand();
  else if (key === 'g') showGallery('duel'); // gallery mid-duel; closing returns here
  else if (key === 'm') toggleMute();
  else if (key === 'r') restart();
});

// --- photogenic deterministic states for screenshots (?shot=title|play|win|loss) ---
function setHand(p, ids) { p.hand = ids.map((id, i) => ({ ...POOL.find(c => c.id === id), uid: id + '-shot' + i })); }
function shotSetup() {
  // Stage a plausible record for the camera; never written to localStorage.
  statsOverride = { wins: 7, losses: 3, streak: 2, bestStreak: 4,
                    achievements: { firstWin: true, combo: true, streak3: true } };
  if (shot === 'title') { showTitle(); return; }
  if (shot === 'play') {
    S.round = 6; S.turn = 'player'; S.selected = 0; S.canSwap = false;
    // Coherent staging: last round's Cinder Whisker left burn 2×2, which
    // ticked once at the start of Madame Miso's round-5 turn (now 2×1,
    // her cap is still round 5's 7 with 2 energy unspent). This turn the
    // damage card came first — Moonfrost (2) for chill 2 — then Kindle
    // Wick (1), so KINDLED +4 is still live for the Blaze in hand and no
    // attack has consumed it. Energy 5 = round-6 cap 8 − 2 − 1, and
    // deck+discard+hand sums to the 57-card deck on both sides.
    Object.assign(S.player, { hp: 21, shield: 5, energy: 5, cap: 8, kindle: 4,
                              burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                              playedThisTurn: 2 });
    Object.assign(S.foe, { hp: 14, shield: 0, energy: 2, cap: 7, kindle: 0,
                           burnDmg: 2, burnTurns: 1, chill: 2, chillDrained: 0 });
    S.player.deck.length = 40; S.foe.deck.length = 41;
    S.player.discard.length = 12; S.foe.discard.length = 11;
    setHand(S.player, ['blaze', 'cinder', 'broth', 'aegis', 'oil']);
    setHand(S.foe, ['eclipse', 'koi', 'aurora', 'spark', 'draft']);
    S.lastPlayed = ['peek', 'frost', 'kindle'].map((id, i) =>
      ({ card: { ...POOL.find(c => c.id === id), uid: id + '-played' }, who: i === 0 ? 'foe' : 'player' }));
    S.log = ['Madame Miso plays Moonlit Peek — draws 2.',
             'Round 6 — your turn. Energy 8, draw a card.',
             'You play Moonfrost — 2 damage, chill 2 (−2 energy next turn).',
             'You play Kindle Wick — next attack +4, draws 1.'];
    $('bubble').textContent = 'My whiskers… still, the night is young.';
    render();
    const f = document.createElement('div');
    f.className = 'floater'; f.textContent = 'CHILL −2'; f.style.color = '#9db8ff';
    f.style.left = '665px'; f.style.top = '34px'; f.style.animation = 'none'; f.style.opacity = '1';
    $('foe-row').appendChild(f);
    return;
  }
  if (shot === 'win' || shot === 'loss') {
    const won = shot === 'win';
    S.round = 6; S.over = true; S.canSwap = false;
    if (won) { statsOverride.wins = 8; statsOverride.streak = 3; }
    else { statsOverride.losses = 4; statsOverride.streak = 0; }
    // Round-6 end state: deck+discard+hand sums to 57 per side, no status
    // badges on the loser, and a bubble that fits the result.
    Object.assign(S.player, { hp: won ? 14 : 0, shield: won ? 5 : 0, energy: 1, cap: 8,
                              kindle: 0, burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                              playedThisTurn: 0 });
    Object.assign(S.foe, { hp: won ? 0 : 11, shield: 0, energy: won ? 3 : 2, cap: 8,
                           kindle: 0, burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                           playedThisTurn: 0 });
    setHand(S.player, ['ember', 'broth', 'wish']);
    setHand(S.foe, ['spark', 'snack', 'aurora', 'peek']);
    S.player.deck.length = won ? 40 : 39; S.player.discard.length = won ? 14 : 15;
    S.foe.deck.length = won ? 40 : 41; S.foe.discard.length = won ? 13 : 12;
    $('bubble').textContent = won ? 'My whiskers… you win tonight, dear.'
                                  : 'The house always purrs last.';
    S.lastPlayed = [{ card: { ...POOL.find(c => c.id === (won ? 'blaze' : 'eclipse')), uid: 'finisher' },
                      who: won ? 'player' : 'foe' }];
    S.log = [won ? 'You play Nine-Tail Blaze — kindled +4, 14 damage. Madame Miso bows!'
                 : 'Madame Miso plays Total Eclipse — 6 damage. The lanterns dim…'];
    render(); showEnd(won);
  }
}

// lanterns strung across the top
$('lanterns').innerHTML = [4, 15, 86, 95].map((x, i) =>
  `<div class="lantern" style="left:${x}%;animation-delay:${i * 0.7}s;transform:scale(${i % 2 ? .8 : 1})"></div>`).join('');
newGame();
render();
if (shot) shotSetup(); else showTitle();
