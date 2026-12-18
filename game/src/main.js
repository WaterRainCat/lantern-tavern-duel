// Lantern Tavern Duel — engine + wiring. A complete original card duel against three
// tavern opponents (Pip / Madame Miso / General Ginger): energy that grows each round,
// 5-card hands, four suits, shields, steals, kindled attacks, burn/chill/cleanse status
// effects, an opening hand swap, a 3-card combo bonus, a card gallery, and a persistent
// win/loss record with achievements. Click or press 1-8, Enter ends turn.
// Long duels cannot stall forever: from round 16, fatigue bites both cats at
// the start of every round (1, then 2, 3, …), ignoring shield — see startTurn.
// Two ways to play: a single duel vs a chosen opponent, or the Tavern Ladder campaign —
// Pip, then Madame Miso, then General Ginger in one run. Life carries between ladder
// duels (recover 10 after each win, never above 30), and every stage you clear drafts
// one of three reward cards as an extra copy in your deck for the rest of the run.
// Lose any ladder duel and the run ends; clear all three to be Tavern Champion.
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
  { id: 'ladder',   name: 'Tavern Champion', desc: 'Clear the Tavern Ladder (all 3 duels)' },
];
function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) return { wins: 0, losses: 0, streak: 0, bestStreak: 0, ladderClears: 0,
                      achievements: {}, ...JSON.parse(raw) };
  } catch { /* private mode / file:// — record just won't persist */ }
  return { wins: 0, losses: 0, streak: 0, bestStreak: 0, ladderClears: 0, achievements: {} };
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
    ` · best streak <b>${s.bestStreak}</b>` +
    (s.ladderClears ? ` · ladder clears <b>${s.ladderClears}</b>` : '') +
    ` · achievements <b>${got}/${ACHIEVEMENTS.length}</b>`;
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
// Tavern Ladder campaign state, or null in a single duel. `stage` indexes
// OPPONENTS (0 Pip → 1 Madame Miso → 2 General Ginger); `playerHp` is the
// life carried into the next duel; `bonus` holds the reward card ids drafted
// after each cleared stage — each becomes one extra copy in your deck for
// every later duel of the run (your deck is 57 + bonus.length cards).
const LADDER_HEAL = 10; // life recovered between ladder duels, capped at 30
const FATIGUE_START = 16; // first round fatigue bites both cats (1, then 2, 3, …)
let ladder = null;
function newGame(opponent = selectedOpponent, { inLadder = false } = {}) {
  selectedOpponent = opponent;
  if (!inLadder) ladder = null; // a plain duel always leaves the campaign
  gameSeq++;
  clearTimeout(endTimer); endTimer = null; // no end panel from the last duel
  S = { player: fresh('You'), foe: fresh(opponent.name, opponent.hp, opponent.shield),
        opponent, round: 1, turn: 'player', over: false, busy: false, log: [],
        lastPlayed: [], selected: 0, canSwap: true, recorded: false, newAchievements: [],
        fatigueAppliedRound: 0, // last round fatigue was dealt (never twice a round)
        mode: inLadder && ladder ? 'ladder' : 'duel',
        ladderStage: inLadder && ladder ? ladder.stage : null,
        bonusCards: inLadder && ladder ? [...ladder.bonus] : [] };
  if (S.mode === 'ladder') {
    // Life carries over from the last duel (already healed by the reward
    // step); shield and statuses start clean, and drafted rewards are
    // shuffled into a fresh deck as extra copies.
    S.player.hp = Math.max(1, Math.min(S.player.maxHp, ladder.playerHp));
    for (const id of S.bonusCards) {
      const c = POOL.find(x => x.id === id);
      if (c) S.player.deck.push({ ...c, uid: id + '-bonus-' + Math.floor(rng() * 1e9) });
    }
    for (let k = S.player.deck.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [S.player.deck[k], S.player.deck[j]] = [S.player.deck[j], S.player.deck[k]];
    }
  }
  for (let i = 0; i < 5; i++) { draw(S.player); draw(S.foe); }
  $('bubble').textContent = S.mode === 'ladder'
    ? ['Hi hi! Ladder stage one — that\'s me! I brought snacks!',
       'So you climbed past Pip. The keeper is next, dear.',
       'Two down. The last lantern is mine, stray.'][S.ladderStage]
    : { easy: 'Hi hi! Wanna play? I brought snacks!',
        normal: 'Care for another round?',
        hard: 'State your business, stray.' }[opponent.id];
  if (S.mode === 'ladder') {
    log(`🏮 Tavern Ladder ${S.ladderStage + 1}/3 — ${opponent.name} (${opponent.difficulty}) awaits. ` +
        `You carry ♥ ${S.player.hp} into this duel.`);
    if (S.bonusCards.length)
      log(`Drafted rewards in your deck: ${S.bonusCards.map(id => POOL.find(c => c.id === id).name).join(', ')}.`);
  } else {
    log(`The lanterns are lit. ${opponent.name} (${opponent.difficulty}) deals the first hand.`);
  }
  log('Your turn — click a glowing card, press 1–8, or Swap hand (S) once.');
}
function startLadder() {
  ladder = { stage: 0, playerHp: 30, bonus: [] };
  newGame(OPPONENTS[0], { inLadder: true });
  overlayMode = null; hideOverlay(); tone(784, .18); tone(1047, .22, 'triangle', .1, .12);
  render();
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
// Floating combat numbers beside the life bar. Consecutive floaters stagger
// sideways so a combo turn reads as separate hits, and they sit over the
// portrait/life area — never over the hand you are about to click. Damage
// shakes + red-flashes the portrait; healing green-flashes it; shield and
// status floaters leave the portrait still.
const floaterSeq = { player: 0, foe: 0 };
function floater(who, text, color, kind = 'status') {
  const row = $(who === 'foe' ? 'foe-row' : 'player-row');
  const el = document.createElement('div');
  el.className = 'floater float-' + kind; el.textContent = text; el.style.color = color;
  const n = floaterSeq[who]++;
  el.style.left = (140 + (n % 3) * 62) + 'px';
  // Foe floaters start below the status badges, in the empty space left of
  // her hand, and rise past the life bar; yours start on the energy row so
  // the rise stays clear of your hand.
  el.style.top = who === 'foe' ? '82px' : '24px';
  row.appendChild(el); setTimeout(() => el.remove(), 1350);
  const frame = row.querySelector('.frame');
  if (kind === 'dmg') {
    frame.classList.remove('shake', 'hitflash'); void row.offsetWidth;
    frame.classList.add('shake', 'hitflash');
  } else if (kind === 'heal') {
    frame.classList.remove('healflash'); void row.offsetWidth;
    frame.classList.add('healflash');
  }
}
function hurt(target, who, amount) {
  const blocked = Math.min(target.shield, amount);
  target.shield -= blocked; target.hp -= amount - blocked;
  if (amount - blocked > 0) floater(who, `−${amount - blocked} ♥`, '#ff7d8d', 'dmg');
  if (blocked > 0) floater(who, `SHIELD −${blocked}`, '#bfe3ff', 'shield');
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
    if (kind === 'steal') { hurt(foe, foeWho, n);
      const got = Math.min(n, me.maxHp - me.hp); me.hp += got;
      // At full life the steal still wounds, but there is nothing to gain —
      // say so, exactly as a heal at full life does, never "+0 ♥".
      floater(who, got > 0 ? `+${got} ♥` : '♥ full', '#8df0b0', 'heal');
      bits.push(got > 0 ? `steals ${n} life` : `steals ${n} life (already full)`); }
    if (kind === 'heal') { const got = Math.min(n, me.maxHp - me.hp); me.hp += got;
      floater(who, got > 0 ? `+${got} ♥` : '♥ full', '#8df0b0', 'heal'); sfx.heal(); bits.push(`heals ${got}`); }
    if (kind === 'shield') { me.shield += n; floater(who, `SHIELD +${n}`, '#bfe3ff', 'shield');
      sfx.shield(); bits.push(`+${n} shield`); }
    if (kind === 'draw') { draw(me, n); bits.push(`draws ${n}`); }
    if (kind === 'energy') { me.energy += n; floater(who, `+${n} energy`, '#ffd94d');
      bits.push(`+${n} energy`); }
    if (kind === 'kindle') { me.kindle += n; floater(who, `KINDLED +${me.kindle}`, '#ffb84d');
      bits.push(`next attack +${n}`); }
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
      floater(who, had ? 'CLEANSED' : 'cleanse', '#8df0b0', 'heal'); sfx.heal();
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
// Fatigue, the anti-stall clock: at the start of every round from
// FATIGUE_START on, BOTH cats simultaneously take escalating damage
// (round 16 → 1, 17 → 2, 18 → 3, …), ignoring shield. It lands before the
// player's burn tick (the round starts before either turn does; the foe's
// burn still ticks at the start of her own turn later that round), and if
// it decides the duel no burn tick follows. If fatigue drops both cats to
// 0 in the same round the house wins ties — the challenger must actually
// outlive the keeper, so stalling into a double KO never pays.
// Returns false if fatigue ended the duel.
function applyFatigue() {
  if (S.round < FATIGUE_START || S.fatigueAppliedRound >= S.round) return true;
  S.fatigueAppliedRound = S.round;
  const n = S.round - FATIGUE_START + 1;
  S.player.hp -= n; S.foe.hp -= n; // simultaneous, shield does not help
  floater('player', `FATIGUE −${n} ♥`, '#d6c8ff', 'dmg');
  floater('foe', `FATIGUE −${n} ♥`, '#d6c8ff', 'dmg');
  sfx.hit();
  log(`☾ Fatigue (round ${S.round}) — both cats take ${n}, ignoring shield. ` +
      `Next round it bites for ${n + 1}.`);
  if (S.player.hp <= 0 && S.foe.hp <= 0)
    log(`Both cats fall to fatigue — the house wins ties, so ${S.foe.name} takes the duel.`);
  if (S.player.hp <= 0) { endGame('foe'); return false; } // includes the double KO
  if (S.foe.hp <= 0) { endGame('player'); return false; }
  return true;
}
// Returns false if fatigue or burn finished the duel at the start of this turn.
// The foe does not draw on round 1: the player didn't either, so both open
// with the 5 cards they were dealt (previously the foe got a free 6th card).
function startTurn(who, drawCard = true) {
  const me = S[who];
  S.turn = who;
  // A round begins with the player's turn, so fatigue is dealt here, once
  // per round, before the player's burn tick.
  if (who === 'player' && !applyFatigue()) return false;
  if (me.burnDmg > 0 && me.burnTurns > 0) { // burn ticks first, ignoring shield
    me.hp -= me.burnDmg; me.burnTurns--;
    floater(who, `BURN −${me.burnDmg} ♥`, '#ff9d45', 'dmg'); sfx.hit();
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
  if (who === 'player' && S.round === FATIGUE_START - 1)
    log(`☾ The lanterns gutter — fatigue begins next round (round ${FATIGUE_START}): ` +
        `both cats take 1, then 2, 3, … ignoring shield. Finish it soon.`);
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
  // (Fatigue can drop both cats at once — then neither keeps a badge.)
  for (const p of [S.player, S.foe]) {
    if (p.hp > 0 && p === S[winner]) continue;
    p.burnDmg = 0; p.burnTurns = 0; p.kindle = 0; expireChill(p);
  }
  const won = winner === 'player';
  log(won ? `${S.foe.name} bows. The tavern is yours tonight!`
          : `The lanterns dim… ${S.foe.name} wins.`);
  (won ? sfx.win : sfx.lose)();
  if (!S.recorded && !shot) { // persist the result exactly once per duel
    S.recorded = true;
    // A ladder run records one result, not three: clearing the final stage
    // is the win, falling at any stage is the loss, and intermediate stage
    // wins only draft a reward. (Combo can still unlock mid-run.)
    const ladderFinal = S.mode === 'ladder' && won && S.ladderStage === OPPONENTS.length - 1;
    const ladderFell = S.mode === 'ladder' && !won;
    if (S.mode !== 'ladder' || ladderFinal || ladderFell) {
      if (won) {
        stats.wins++; stats.streak++;
        stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
        if (unlock('firstWin')) S.newAchievements.push('firstWin');
        if (stats.streak >= 3 && unlock('streak3')) S.newAchievements.push('streak3');
        if (S.opponent.id === 'hard' && unlock('hardWin')) S.newAchievements.push('hardWin');
        if (ladderFinal) {
          stats.ladderClears = (stats.ladderClears || 0) + 1;
          if (unlock('ladder')) S.newAchievements.push('ladder');
        }
      } else { stats.losses++; stats.streak = 0; }
    }
    saveStats();
  }
  render();
  // Guard by game sequence: pressing R inside the 900 ms window starts a
  // fresh duel that this stale panel must not freeze.
  const seq = gameSeq;
  clearTimeout(endTimer);
  endTimer = setTimeout(() => {
    if (seq !== gameSeq || !S.over) return;
    if (S.mode === 'ladder') showLadderStep(won); else showEnd(won);
  }, shot ? 0 : 900);
}

// --- rendering the whole table ---
let bannerTurn = null; // flash the turn banner only when the turn actually flips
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
    `<br>Your deck <b>${S.player.deck.length}</b> · discard <b>${S.player.discard.length}</b>` +
    (S.bonusCards.length ? ` · drafted <b>+${S.bonusCards.length}</b>` : '');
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
  const ladderTag = S.mode === 'ladder' ? `🏮 Ladder ${S.ladderStage + 1}/3 · ` : '';
  // Fatigue warning in the banner from two rounds out, then the next bite.
  const fatigueTag = S.round >= FATIGUE_START
    ? ` · ☾ Fatigue −${S.round - FATIGUE_START + 2} next round`
    : S.round >= FATIGUE_START - 2 ? ` · ☾ Fatigue from round ${FATIGUE_START}` : '';
  if (bannerTurn !== null && bannerTurn !== S.turn && !S.over) {
    const b = $('turnbanner');
    b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
  }
  bannerTurn = S.turn;
  $('turnbanner').textContent = S.over
    ? (S.mode === 'ladder' ? `🏮 Ladder ${S.ladderStage + 1}/3 · the duel is decided` : 'The duel is decided')
    : `${ladderTag}Round ${S.round} · ${S.turn === 'player' ? 'Your turn — play cards, then End Turn' : `${S.foe.name}'s turn…`}${fatigueTag}`;
  $('vs').innerHTML = S.mode === 'ladder'
    ? `🏮 Tavern Ladder — ${OPPONENTS.map((o, i) =>
        i < S.ladderStage ? `✓ ${o.name}` : i === S.ladderStage ? `<b>${o.name}</b>` : o.name).join(' → ')}` +
      `<br>Life carries over · +${LADDER_HEAL} ♥ after each win` +
      (S.bonusCards.length
        ? `<br>Drafted: ${S.bonusCards.map(id => POOL.find(c => c.id === id).name).join(', ')}`
        : '<br>Win to draft a reward card')
    : 'First to empty the other\'s life<br>wins the tavern tonight.';
  $('restart').textContent = S.mode === 'ladder' ? '↻ Restart ladder' : '↻ New duel';
  $('restart').title = S.mode === 'ladder' ? 'Restart the whole Tavern Ladder (R)' : 'New duel (R)';
  $('log').innerHTML = S.log.map(m => `<div>${m}</div>`).join('');
  // Combo meter: always visible on your turn so the 3-card goal is obvious.
  const played = S.player.playedThisTurn;
  $('combo').textContent = !myTurn ? ''
    : played >= 3 ? '◆◆◆ Combo landed! (+2 damage)'
    : `◆`.repeat(played) + '◇'.repeat(3 - played) +
      (played === 2 ? ' One more card = COMBO +2!' : ` Combo: play ${3 - played} more card${3 - played === 1 ? '' : 's'} this turn for +2 damage`);
  $('endturn').disabled = !myTurn;
  // Pulse End Turn when nothing in hand is affordable — the obvious next move.
  $('endturn').classList.toggle('pulse',
    myTurn && !S.player.hand.some(c => c.cost <= S.player.energy));
  // First-duel coach: one short instruction at a time, gone once you have a
  // recorded result. Screenshot states stage a record, so it never photobombs.
  const coach = $('coach');
  const firstDuel = shownStats().wins + shownStats().losses === 0;
  coach.textContent = !firstDuel || S.over ? ''
    : S.busy || S.turn !== 'player' ? `☾ ${S.foe.name} is playing — watch her cards land on the table…`
    : S.round === 1 && played === 0
      ? '👆 Click a gold-glowing card to play it — or ⇄ Swap hand once if you dislike it'
    : S.round === 1 && played < 3
      ? 'Nice! Keep playing while you have energy — 3 cards in a turn = COMBO +2, then End Turn ⏎'
    : S.round === 2 && played === 0
      ? `Energy refilled and grew! Empty ${S.foe.name}'s ♥ first — shield blocks damage, healing keeps you alive`
    : '';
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
let overlayMode = null; // 'title' | 'gallery' | 'end' | 'reward' | 'ladderEnd' | null
function showTitle() {
  overlayMode = 'title';
  overlay(`<div class="panel title-panel">
    <h1>🏮 Lantern Tavern Duel</h1>
    <p class="pitch">Outplay the tavern cats at cards: spend energy, chain a 3-card combo,
       and <b>empty their ♥ before they empty yours</b>.</p>
    <div class="howto">
      <div class="step"><b><span class="n">1</span>Play glowing cards</b>
        Click a gold-glowing card — its number is the energy it costs.</div>
      <div class="step"><b><span class="n">2</span>Chain 3 for a combo</b>
        The 3rd card you play in one turn deals +2 bonus damage.</div>
      <div class="step"><b><span class="n">3</span>End Turn, they strike back</b>
        Energy refills &amp; grows each round (3 → 8). Shield blocks damage.</div>
    </div>
    <div class="opponents">${OPPONENTS.map((o, i) => `
      <button class="opponent${o.id === selectedOpponent.id ? ' selected' : ''}" data-opponent="${o.id}"
        aria-pressed="${o.id === selectedOpponent.id}">
        <span class="frame" style="display:block">${catSVG('foe', o.id)}</span>
        <div class="oname">${o.name}</div>
        <div class="odiff ${o.id}">${o.difficulty}</div>
        <div class="oblurb">${o.blurb}</div>
        <div class="okey">🏮 Ladder stage ${i + 1} · press ${i + 1}</div>
      </button>`).join('')}</div>
    <p class="goodtoknow">You start at <b>♥ 30</b> · <b>Burn</b> ticks each turn · <b>Chill</b> drains
       energy · <b>Cleanse</b> cures both · from round ${FATIGUE_START} <b>fatigue</b> bites both
       cats — no stalling.<br>
       🏮 <b>Tavern Ladder:</b> beat all three cats in one run — life carries over
       (+${LADDER_HEAL} ♥ per win), draft a reward card after each stage, lose once and it's over.</p>
    ${shownStats().wins + shownStats().losses > 0
      ? `<div class="record">${recordLine()}</div>${achievementChips()}` : ''}
    <div class="title-actions">
      <button class="btn big pulse" id="start">▶ &nbsp;Play — Duel vs ${selectedOpponent.name}</button>
      <button class="btn big ladder-btn" id="start-ladder">🏮 &nbsp;Tavern Ladder</button>
      <button class="btn ghost" id="gallery-btn">▦ All ${POOL.length} cards</button>
    </div>
    <div class="keys">Pick a cat above, then <b>Enter</b> to duel · <b>L</b> ladder · <b>G</b> gallery ·
      in duel: <b>1–8</b> play · <b>S</b> swap hand · <b>Enter</b> end turn · <b>R</b> restart · <b>T</b> title</div>
  </div>`);
  document.querySelectorAll('.opponent').forEach(el =>
    el.addEventListener('click', () => selectOpponent(el.dataset.opponent)));
  $('start').addEventListener('click', startDuel);
  $('start-ladder').addEventListener('click', startLadder);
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
let galleryReturn = 'title'; // 'title' | 'duel' | 'reward' — where closing lands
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
    <div class="title-actions"><button class="btn big" id="gallery-close">← Back to ${galleryReturn === 'duel' ? 'duel' : galleryReturn === 'reward' ? 'reward draft' : 'title'}</button></div>
    <div class="keys" style="text-align:center">Press <b>Esc</b> or <b>G</b> to close · scroll for every suit</div>
  </div>`);
  $('gallery-close').addEventListener('click', closeGallery);
}
function closeGallery() {
  if (galleryReturn === 'duel') { overlayMode = null; hideOverlay(); render(); }
  else if (galleryReturn === 'reward') showReward(false); // same three cards, no re-roll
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
      <button class="btn big ladder-btn" id="end-ladder">🏮 &nbsp;Tavern Ladder</button>
      <button class="btn ghost" id="change-opponent">Choose opponent</button>
    </div>
    <div class="keys">Press <b>R</b> for a rematch · <b>L</b> to climb the Tavern Ladder</div>
  </div>`);
  $('again').addEventListener('click', restart);
  $('end-ladder').addEventListener('click', startLadder);
  $('change-opponent').addEventListener('click', goTitle);
}

// --- Tavern Ladder: reward draft, champion and fallen-run panels ---
function ladderProgressHTML(currentStage, clearedAll = false) {
  return `<div class="ladder-progress">${OPPONENTS.map((o, i) =>
    `${i ? '<span class="ladder-arrow">→</span>' : ''}<span class="ladder-step${
      clearedAll || i < currentStage ? ' done' : i === currentStage ? ' current' : ''}">${
      clearedAll || i < currentStage ? '✓ ' : ''}${i + 1}. ${o.name}</span>`).join('')}</div>`;
}
function bonusListHTML(ids) {
  if (!ids.length) return '';
  return `<div class="bonus-list">Drafted into your deck: ${ids.map(id =>
    `<b>${POOL.find(c => c.id === id).name}</b>`).join(' · ')}</div>`;
}
let rewardChoices = [];
let rewardSelected = 0;
function rollRewards() {
  // Three distinct cards, with at least one rare/epic so the draft always
  // offers a real decision (a second copy of a card you own is fine — it is
  // an extra copy in the deck, exactly as the rules say).
  const deck = [...POOL];
  for (let k = deck.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [deck[k], deck[j]] = [deck[j], deck[k]];
  }
  const picks = deck.slice(0, 3);
  if (!picks.some(c => c.rarity !== 'common')) {
    const shiny = deck.slice(3).find(c => c.rarity !== 'common');
    if (shiny) picks[2] = shiny;
  }
  return picks;
}
function showLadderStep(won) {
  if (!ladder) { showEnd(won); return; } // defensive: campaign already left
  if (!won) return showLadderFallen();
  if (S.ladderStage >= OPPONENTS.length - 1) return showLadderChampion();
  rewardChoices = rollRewards();
  rewardSelected = 0;
  showReward(true);
}
function showReward() {
  overlayMode = 'reward';
  const healedTo = Math.min(S.player.maxHp, S.player.hp + LADDER_HEAL);
  const next = OPPONENTS[S.ladderStage + 1];
  overlay(`<div class="panel title-panel">
    <h1>🏮 Stage ${S.ladderStage + 1} Cleared!</h1>
    <h2>${S.foe.name} bows out — choose a reward card for the rest of the run</h2>
    ${ladderProgressHTML(S.ladderStage + 1)}
    <p>You finished at <b>♥ ${Math.max(0, S.player.hp)}</b>; the tavern feeds you and you
       recover <b>+${LADDER_HEAL} ♥</b> (→ <b>♥ ${healedTo}</b>, max 30) before facing
       <b>${next.name}</b> (${next.difficulty}, ♥ ${next.hp}${next.shield ? ` + ${next.shield} shield` : ''}).
       The card you pick joins your deck as an extra copy; shield and statuses reset.</p>
    ${bonusListHTML(ladder.bonus)}
    <div class="reward-cards">${rewardChoices.map((c, i) => `
      <button class="reward-card${i === rewardSelected ? ' selected' : ''}" data-reward="${i}"
        aria-label="Draft ${c.name}">
        ${cardHTML({ ...c, uid: 'reward-' + c.id }, { key: i + 1 })}
      </button>`).join('')}</div>
    <div class="keys"><b>1–3</b> draft that card · <b>←/→</b> browse · <b>Enter</b> draft highlighted ·
      <b>G</b> gallery · <b>R</b> restart ladder · <b>T</b> abandon to title</div>
  </div>`);
  document.querySelectorAll('.reward-card').forEach(el => {
    el.addEventListener('click', () => chooseReward(Number(el.dataset.reward)));
    el.addEventListener('mouseenter', () => {
      rewardSelected = Number(el.dataset.reward);
      document.querySelectorAll('.reward-card').forEach((x, i) =>
        x.classList.toggle('selected', i === rewardSelected));
    });
  });
}
function chooseReward(i) {
  if (overlayMode !== 'reward' || !ladder || !rewardChoices[i]) return;
  const card = rewardChoices[i];
  ladder.bonus.push(card.id);
  ladder.playerHp = Math.min(S.player.maxHp, S.player.hp + LADDER_HEAL);
  ladder.stage = S.ladderStage + 1;
  rewardChoices = [];
  tone(880, .16); tone(1175, .2, 'triangle', .1, .1);
  toast(`🏮 Drafted ${card.name} — extra copy in your deck`);
  newGame(OPPONENTS[ladder.stage], { inLadder: true });
  overlayMode = null; hideOverlay(); render();
}
function showLadderChampion() {
  overlayMode = 'ladderEnd';
  overlay(`<div class="panel title-panel">
    <h1>🏮 Tavern Champion!</h1>
    <h2>Pip, Madame Miso and General Ginger all bow — every lantern in the house is lit for you</h2>
    ${ladderProgressHTML(OPPONENTS.length, true)}
    <div class="showcase">${(ladder.bonus.length ? ladder.bonus : ['cinder', 'frost', 'aurora'])
      .map(id => cardHTML({ ...POOL.find(c => c.id === id), uid: 'champ-' + id }, { cls: 'small' })).join('')}</div>
    <p>You cleared the Tavern Ladder with <b>♥ ${Math.max(0, S.player.hp)}</b> to spare,
       finishing General Ginger in round <b>${S.round}</b> of the final duel.
       Madame Miso declares your mackerel tab settled for the season.</p>
    ${bonusListHTML(ladder.bonus)}
    <div class="record">${recordLine()}</div>
    ${achievementChips()}
    ${S.newAchievements.length ? `<p style="color:#ffd94d">★ New achievement${S.newAchievements.length > 1 ? 's' : ''} unlocked!</p>` : ''}
    <div class="title-actions">
      <button class="btn big ladder-btn" id="ladder-again">🏮 &nbsp;Climb again</button>
      <button class="btn ghost" id="ladder-title">Title</button>
    </div>
    <div class="keys">Press <b>L</b> or <b>R</b> to run the ladder again · <b>T</b> for title</div>
  </div>`);
  $('ladder-again').addEventListener('click', startLadder);
  $('ladder-title').addEventListener('click', goTitle);
}
function showLadderFallen() {
  overlayMode = 'ladderEnd';
  const reached = S.ladderStage + 1;
  overlay(`<div class="panel title-panel">
    <h1>☾ The Ladder Ends</h1>
    <h2>${S.foe.name} stops your climb at stage ${reached} of 3 — the lanterns dim, but the tea is warm</h2>
    ${ladderProgressHTML(S.ladderStage)}
    ${showcase()}
    <p>You ${reached === 1 ? 'fell at the first table' : `cleared ${reached - 1} stage${reached > 2 ? 's' : ''} before falling`}
       to <b>${S.foe.name}</b> (${S.opponent.difficulty}) in round <b>${S.round}</b>.
       Drafted cards return to the house; a new run starts fresh at ♥ 30 vs Pip.</p>
    ${bonusListHTML(ladder.bonus)}
    <div class="record">${recordLine()}</div>
    ${achievementChips()}
    <div class="title-actions">
      <button class="btn big ladder-btn" id="ladder-again">🏮 &nbsp;Retry the Ladder</button>
      <button class="btn ghost" id="ladder-title">Title</button>
    </div>
    <div class="keys">Press <b>L</b> or <b>R</b> to retry from Pip · <b>T</b> for title</div>
  </div>`);
  $('ladder-again').addEventListener('click', startLadder);
  $('ladder-title').addEventListener('click', goTitle);
}
function restart() {
  // R restarts what you are playing: the whole ladder mid-run (the reward
  // draft included), else the duel. Restarting mid-run records no result —
  // the abandoned run's stages and drafted cards are simply discarded.
  rewardChoices = []; rewardSelected = 0;
  if (S.mode === 'ladder' && ladder) { startLadder(); return; }
  newGame(); overlayMode = null; hideOverlay(); render();
}
function goTitle() {
  // T abandons the duel/run back to the title, likewise recording nothing:
  // newGame without inLadder leaves the campaign and drops drafted cards.
  rewardChoices = []; rewardSelected = 0;
  newGame(); render(); showTitle();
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
    else if (key === 'l') startLadder();
    else if (key === 'g') showGallery();
    else if (key === 'm') toggleMute();
    return;
  }
  if (overlayMode === 'reward') {
    if (e.key >= '1' && e.key <= '3') chooseReward(Number(e.key) - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      rewardSelected = (rewardSelected + (e.key === 'ArrowRight' ? 1 : rewardChoices.length - 1))
        % rewardChoices.length;
      showReward();
    }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseReward(rewardSelected); }
    else if (key === 'g') showGallery('reward');
    else if (key === 'r') restart(); // restart the whole ladder, draft discarded
    else if (key === 't') goTitle(); // abandon the run back to the title
    else if (key === 'm') toggleMute();
    return;
  }
  if (overlayMode === 'ladderEnd') {
    if (e.key === 'Enter' || e.key === ' ' || key === 'r' || key === 'l') {
      e.preventDefault(); startLadder();
    }
    else if (key === 't' || e.key === 'Escape') goTitle();
    else if (key === 'm') toggleMute();
    return;
  }
  if (overlayMode === 'end') {
    if (e.key === 'Enter' || e.key === ' ' || key === 'r') { e.preventDefault(); restart(); }
    else if (key === 'l') startLadder();
    else if (key === 't') goTitle();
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
  else if (key === 'r') restart(); // whole ladder mid-run, else this duel
  else if (key === 't') goTitle(); // abandon duel/run back to the title
});

// --- photogenic deterministic states for screenshots (?shot=title|play|win|loss) ---
function setHand(p, ids) { p.hand = ids.map((id, i) => ({ ...POOL.find(c => c.id === id), uid: id + '-shot' + i })); }
function shotSetup() {
  // Stage a plausible record for the camera; never written to localStorage.
  statsOverride = { wins: 7, losses: 3, streak: 2, bestStreak: 4,
                    achievements: { firstWin: true, combo: true, streak3: true } };
  if (shot === 'title') { showTitle(); return; }
  if (shot === 'play') {
    // Stage the Tavern Ladder mid-run: Pip is cleared, one reward (Nine-Tail
    // Blaze) is drafted into the deck, and Madame Miso is stage 2 of 3.
    ladder = { stage: 1, playerHp: 21, bonus: ['blaze'] };
    S.mode = 'ladder'; S.ladderStage = 1; S.bonusCards = ['blaze'];
    S.round = 6; S.turn = 'player'; S.selected = 0; S.canSwap = false;
    // Coherent staging: last round's Cinder Whisker left burn 2×2, which
    // ticked once at the start of Madame Miso's round-5 turn (now 2×1,
    // her cap is still round 5's 7 with 2 energy unspent). This turn the
    // damage card came first — Moonfrost (2) for chill 2 — then Kindle
    // Wick (1), so KINDLED +4 is still live for the drafted Blaze in hand
    // and no attack has consumed it. Energy 5 = round-6 cap 8 − 2 − 1;
    // deck+discard+hand sums to 58 for you (57 + 1 drafted reward) and
    // 57 for Madame Miso.
    Object.assign(S.player, { hp: 21, shield: 5, energy: 5, cap: 8, kindle: 4,
                              burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                              playedThisTurn: 2 });
    Object.assign(S.foe, { hp: 14, shield: 0, energy: 2, cap: 7, kindle: 0,
                           burnDmg: 2, burnTurns: 1, chill: 2, chillDrained: 0 });
    S.player.deck.length = 41; S.foe.deck.length = 41;
    S.player.discard.length = 12; S.foe.discard.length = 11;
    setHand(S.player, ['blaze', 'cinder', 'broth', 'aegis', 'oil']);
    setHand(S.foe, ['eclipse', 'koi', 'aurora', 'spark', 'draft']);
    S.lastPlayed = ['peek', 'frost', 'kindle'].map((id, i) =>
      ({ card: { ...POOL.find(c => c.id === id), uid: id + '-played' }, who: i === 0 ? 'foe' : 'player' }));
    S.log = ['🏮 Ladder 2/3 — drafted Nine-Tail Blaze after Pip, recovered +10 ♥.',
             'Round 6 — your turn. Energy 8, draw a card.',
             'You play Moonfrost — 2 damage, chill 2 (−2 energy next turn).',
             'You play Kindle Wick — next attack +4, draws 1.'];
    $('bubble').textContent = 'My whiskers… still, the night is young.';
    render();
    // Freeze this turn's combat floaters for the camera, where live play
    // puts them: damage first, then the chill it came with.
    for (const [text, color, kind, left] of [
      ['−2 ♥', '#ff7d8d', 'dmg', '104px'],
      ['CHILL −2', '#9db8ff', 'status', '196px'],
    ]) {
      const f = document.createElement('div');
      f.className = 'floater float-' + kind; f.textContent = text; f.style.color = color;
      f.style.left = left; f.style.top = '104px'; f.style.animation = 'none'; f.style.opacity = '1';
      $('foe-row').appendChild(f);
    }
    return;
  }
  if (shot === 'win') {
    // The win shot is the Tavern Ladder champion panel: General Ginger just
    // fell in the final duel, with both drafted rewards on show.
    ladder = { stage: 2, playerHp: 14, bonus: ['blaze', 'aurora'] };
    S.mode = 'ladder'; S.ladderStage = 2; S.bonusCards = ['blaze', 'aurora'];
    S.opponent = OPPONENTS[2]; selectedOpponent = OPPONENTS[2];
    S.foe.name = OPPONENTS[2].name; S.foe.maxHp = OPPONENTS[2].hp;
    S.round = 6; S.over = true; S.canSwap = false;
    statsOverride.wins = 8; statsOverride.streak = 3; statsOverride.ladderClears = 1;
    statsOverride.achievements = { firstWin: true, combo: true, streak3: true,
                                   hardWin: true, ladder: true };
    S.newAchievements = ['ladder'];
    // deck+discard+hand sums to 59 for you (57 + 2 drafted) and 57 for him;
    // no status badges on the loser.
    Object.assign(S.player, { hp: 14, shield: 5, energy: 1, cap: 8, kindle: 0,
                              burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                              playedThisTurn: 0 });
    Object.assign(S.foe, { hp: 0, shield: 0, energy: 3, cap: 8, kindle: 0,
                           burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                           playedThisTurn: 0 });
    setHand(S.player, ['ember', 'broth', 'wish']);
    setHand(S.foe, ['spark', 'snack', 'aurora', 'peek']);
    S.player.deck.length = 42; S.player.discard.length = 14;
    S.foe.deck.length = 40; S.foe.discard.length = 13;
    $('bubble').textContent = 'Impossible… the Watch salutes you.';
    S.lastPlayed = [{ card: { ...POOL.find(c => c.id === 'blaze'), uid: 'finisher' }, who: 'player' }];
    S.log = ['You play Nine-Tail Blaze — kindled +4, 14 damage. General Ginger bows!'];
    render(); showLadderChampion();
    return;
  }
  if (shot === 'loss') {
    S.round = 6; S.over = true; S.canSwap = false;
    statsOverride.losses = 4; statsOverride.streak = 0;
    // Round-6 end state: deck+discard+hand sums to 57 per side, no status
    // badges on the loser, and a bubble that fits the result.
    Object.assign(S.player, { hp: 0, shield: 0, energy: 1, cap: 8,
                              kindle: 0, burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                              playedThisTurn: 0 });
    Object.assign(S.foe, { hp: 11, shield: 0, energy: 2, cap: 8,
                           kindle: 0, burnDmg: 0, burnTurns: 0, chill: 0, chillDrained: 0,
                           playedThisTurn: 0 });
    setHand(S.player, ['ember', 'broth', 'wish']);
    setHand(S.foe, ['spark', 'snack', 'aurora', 'peek']);
    S.player.deck.length = 39; S.player.discard.length = 15;
    S.foe.deck.length = 41; S.foe.discard.length = 12;
    $('bubble').textContent = 'The house always purrs last.';
    S.lastPlayed = [{ card: { ...POOL.find(c => c.id === 'eclipse'), uid: 'finisher' }, who: 'foe' }];
    S.log = ['Madame Miso plays Total Eclipse — 6 damage. The lanterns dim…'];
    render(); showEnd(false);
  }
}

// lanterns strung across the top
$('lanterns').innerHTML = [4, 15, 86, 95].map((x, i) =>
  `<div class="lantern" style="left:${x}%;animation-delay:${i * 0.7}s;transform:scale(${i % 2 ? .8 : 1})"></div>`).join('');
newGame();
render();
if (shot) shotSetup(); else showTitle();
