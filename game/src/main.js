// Lantern Tavern Duel — engine + wiring. A complete original card duel vs Madame Miso:
// 30 life each, energy that grows each round, 5-card hands, four suits, shields, steals,
// kindled attacks, draw engines and a 3-card combo bonus. Click or press 1-7, Enter ends turn.
import { POOL, SUITS, buildDeck } from './cards.js';
import { planTurn, taunt } from './ai.js';
import { cardHTML, cardBackHTML, catSVG, hearts, energyOrbs } from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || (Date.now() % 100000));
const shot = params.get('shot');
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry(seed);

const $ = id => document.getElementById(id);
const fresh = name => ({ name, hp: 30, shield: 0, energy: 3, cap: 3, kindle: 0,
  hand: [], deck: buildDeck(rng), discard: [], playedThisTurn: 0 });
let S;
function newGame() {
  S = { player: fresh('You'), foe: fresh('Madame Miso'), round: 1, turn: 'player',
        over: false, busy: false, log: [], lastPlayed: [], selected: 0, muted: false };
  for (let i = 0; i < 5; i++) { draw(S.player); draw(S.foe); }
  log('The lanterns are lit. Madame Miso deals the first hand.');
  log('Your turn — click a glowing card, or press 1–5.');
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
  if (S.muted) return;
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
  S.lastPlayed = [...S.lastPlayed.slice(-2), { card, who }];
  sfx.play();
  const bits = [];
  for (const [kind, n] of card.fx) {
    if (kind === 'dmg') { const total = n + me.kindle;
      if (me.kindle) bits.push(`kindled +${me.kindle}`); me.kindle = 0;
      hurt(foe, foeWho, total); bits.push(`${total} damage`); }
    if (kind === 'steal') { hurt(foe, foeWho, n); me.hp = Math.min(30, me.hp + n);
      floater(who, `+${n} ♥`, '#8df0b0'); bits.push(`steals ${n} life`); }
    if (kind === 'heal') { const got = Math.min(n, 30 - me.hp); me.hp += got;
      floater(who, `+${got} ♥`, '#8df0b0'); sfx.heal(); bits.push(`heals ${got}`); }
    if (kind === 'shield') { me.shield += n; floater(who, `SHIELD +${n}`, '#bfe3ff');
      sfx.shield(); bits.push(`+${n} shield`); }
    if (kind === 'draw') { draw(me, n); bits.push(`draws ${n}`); }
    if (kind === 'energy') { me.energy += n; bits.push(`+${n} energy`); }
    if (kind === 'kindle') { me.kindle += n; bits.push(`next attack +${n}`); }
  }
  if (me.playedThisTurn === 3) { // tavern combo: third card in a turn stings
    hurt(foe, foeWho, 2); bits.push('COMBO +2 damage'); }
  log(`${me.name} plays ${card.name} — ${bits.join(', ')}.`);
  if (foe.hp <= 0) endGame(who);
  render(true);
}
function startTurn(who) {
  const me = S[who];
  me.cap = Math.min(3 + S.round - 1, 8); me.energy = me.cap;
  me.playedThisTurn = 0; draw(me, 1);
  S.turn = who;
  if (who === 'player') log(`Round ${S.round} — your turn. Energy ${me.energy}, draw a card.`);
}
async function endPlayerTurn() {
  if (S.over || S.busy || S.turn !== 'player') return;
  S.busy = true; render();
  $('bubble').textContent = taunt(S, rng);
  startTurn('foe'); log('Madame Miso sips her tea, then strikes…'); render();
  await wait(650);
  for (const uid of planTurn(S, 'foe')) {
    if (S.over) break;
    const card = S.foe.hand.find(c => c.uid === uid);
    if (card && card.cost <= S.foe.energy) { playCard('foe', card); await wait(780); }
  }
  if (!S.over) { S.round++; startTurn('player'); }
  S.busy = false; render();
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function endGame(winner) {
  S.over = true;
  const won = winner === 'player';
  log(won ? 'Madame Miso bows. The tavern is yours tonight!' : 'The lanterns dim… Madame Miso wins.');
  (won ? sfx.win : sfx.lose)();
  setTimeout(() => showEnd(won), shot ? 0 : 900);
}

// --- rendering the whole table ---
const revealFoe = () => shot === 'play' || shot === 'title';
function render(animateLast = false) {
  $('foe-cat').innerHTML = catSVG('foe');
  $('player-cat').innerHTML = catSVG('player');
  $('foe-life').innerHTML = hearts(S.foe.hp, S.foe.shield);
  $('player-life').innerHTML = hearts(S.player.hp, S.player.shield);
  $('foe-energy').innerHTML = energyOrbs(S.foe.energy, S.foe.cap) +
    (S.foe.kindle ? ` <span style="color:#ffb84d">◆ kindled +${S.foe.kindle}</span>` : '');
  $('player-energy').innerHTML = energyOrbs(S.player.energy, S.player.cap) +
    (S.player.kindle ? ` <span style="color:#ffb84d">◆ kindled +${S.player.kindle}</span>` : '');
  $('foe-deck').innerHTML = `Madame Miso's deck <b>${S.foe.deck.length}</b> · discard <b>${S.foe.discard.length}</b>` +
    `<br>Your deck <b>${S.player.deck.length}</b> · discard <b>${S.player.discard.length}</b>`;
  $('foe-hand').innerHTML = S.foe.hand.map(c => revealFoe()
    ? cardHTML(c, { cls: 'small' }) : cardBackHTML('small')).join('');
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
    : `Round ${S.round} · ${S.turn === 'player' ? 'Your turn — play cards, then End Turn' : "Madame Miso's turn…"}`;
  $('log').innerHTML = S.log.map(m => `<div>${m}</div>`).join('');
  $('combo').textContent = S.player.playedThisTurn === 2 ? '◆ One more card = COMBO +2 damage!'
    : S.player.playedThisTurn >= 3 ? '◆ Combo landed!' : '';
  $('endturn').disabled = !myTurn;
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
  S.selected = Math.min(i, S.player.hand.length - 2);
  playCard('player', card);
}
function overlay(html) { const o = $('overlay'); o.innerHTML = html; o.classList.add('show'); }
function hideOverlay() { $('overlay').classList.remove('show'); $('overlay').innerHTML = ''; }
function showcase() {
  const pick = ['blaze', 'eclipse', 'koi'].map(id => POOL.find(c => c.id === id));
  return `<div class="showcase">${pick.map(c => cardHTML({ ...c, uid: c.id }, { cls: 'small' })).join('')}</div>`;
}
function showTitle() {
  overlay(`<div class="panel">
    <h1>Lantern Tavern Duel</h1>
    <h2>A moonlit card duel against Madame Miso, keeper of the tavern</h2>
    ${showcase()}
    <p>Both cats start at <b>♥ 30 life</b>. Each round your energy grows — spend it on
       Lantern fire, Moon tricks, Fish feasts and Star shields. Play <b>3 cards in one turn</b>
       for a combo sting. Empty her life before she empties yours.</p>
    <div class="suits">${Object.values(SUITS).map(s =>
      `<span><b style="color:${s.color}">${s.glyph}</b>${s.name}</span>`).join('')}</div>
    <p><button class="btn big" id="start">▶ &nbsp;Start the duel</button></p>
    <div class="keys"><b>Click</b> a card or press <b>1–7</b> · <b>Enter</b> end turn · <b>M</b> sound · <b>R</b> new duel</div>
  </div>`);
  $('start').addEventListener('click', () => { hideOverlay(); tone(784, .18); render(); });
}
function showEnd(won) {
  overlay(`<div class="panel">
    <h1>${won ? '🏮 You Win!' : '☾ Madame Miso Wins'}</h1>
    <h2>${won ? 'The tavern erupts — free mackerel for the Lantern Cat!' :
                'She pours you a consoling tea. “Another round, dear?”'}</h2>
    ${showcase()}
    <p>Final life — You <b>♥ ${Math.max(0, S.player.hp)}</b> · Madame Miso <b>♥ ${Math.max(0, S.foe.hp)}</b>
       · decided in round <b>${S.round}</b>.</p>
    <p><button class="btn big" id="again">↻ &nbsp;Rematch</button></p>
    <div class="keys">Press <b>R</b> or click Rematch for a fresh shuffle</div>
  </div>`);
  $('again').addEventListener('click', restart);
}
function restart() { newGame(); hideOverlay(); $('bubble').textContent = 'Care for another round?'; render(); }

// --- input ---
$('endturn').addEventListener('click', endPlayerTurn);
$('restart').addEventListener('click', restart);
$('mute').addEventListener('click', toggleMute);
function toggleMute() { S.muted = !S.muted; $('mute').textContent = S.muted ? '♪ Sound off' : '♪ Sound on'; }
document.addEventListener('keydown', e => {
  if (e.key >= '1' && e.key <= '7') { S.selected = Number(e.key) - 1; tryPlay(S.selected); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault();
    if ($('overlay').classList.contains('show')) { const b = $('start') || $('again'); if (b) b.click(); }
    else endPlayerTurn(); }
  else if (e.key === 'ArrowRight') { S.selected = Math.min(S.selected + 1, S.player.hand.length - 1); render(); }
  else if (e.key === 'ArrowLeft') { S.selected = Math.max(S.selected - 1, 0); render(); }
  else if (e.key.toLowerCase() === 'm') toggleMute();
  else if (e.key.toLowerCase() === 'r') restart();
});

// --- photogenic deterministic states for screenshots (?shot=title|play|win|loss) ---
function setHand(p, ids) { p.hand = ids.map((id, i) => ({ ...POOL.find(c => c.id === id), uid: id + '-shot' + i })); }
function shotSetup() {
  if (shot === 'title') { showTitle(); return; }
  if (shot === 'play') {
    S.round = 4; S.turn = 'player'; S.selected = 0;
    Object.assign(S.player, { hp: 21, shield: 5, energy: 5, cap: 6, kindle: 4, playedThisTurn: 2 });
    Object.assign(S.foe, { hp: 14, shield: 0, energy: 2, cap: 6 });
    S.player.deck.length = 29; S.foe.deck.length = 30;
    S.player.discard.length = 8; S.foe.discard.length = 7;
    setHand(S.player, ['blaze', 'swipe', 'feast', 'aegis', 'oil']);
    setHand(S.foe, ['eclipse', 'koi', 'wish', 'spark', 'snack']);
    S.lastPlayed = ['kindle', 'pick', 'comet'].map((id, i) =>
      ({ card: { ...POOL.find(c => c.id === id), uid: id + '-played' }, who: i === 1 ? 'foe' : 'player' }));
    S.log = ['Madame Miso plays Pickpocket — steals 3 life.',
             'You play Comet Tail — 7 damage.',
             'Round 4 — your turn. Energy 5, draw a card.',
             'Kindled! Nine-Tail Blaze would deal 14 — one more card triggers the COMBO.'];
    $('bubble').textContent = 'My whiskers… still, the night is young.';
    render();
    const f = document.createElement('div');
    f.className = 'floater'; f.textContent = '−7 ♥'; f.style.color = '#ff7d8d';
    f.style.left = '372px'; f.style.top = '60px'; f.style.animation = 'none'; f.style.opacity = '1';
    $('foe-row').appendChild(f);
    return;
  }
  if (shot === 'win' || shot === 'loss') {
    const won = shot === 'win';
    S.round = 6; S.over = true;
    Object.assign(S.player, { hp: won ? 14 : 0, shield: won ? 5 : 0, energy: 1, cap: 8 });
    Object.assign(S.foe, { hp: won ? 0 : 11, shield: 0, energy: 3, cap: 8 });
    setHand(S.player, ['ember', 'feast', 'wish']);
    setHand(S.foe, ['spark', 'snack', 'aegis', 'peek']);
    S.lastPlayed = [{ card: { ...POOL.find(c => c.id === (won ? 'blaze' : 'eclipse')), uid: 'finisher' },
                      who: won ? 'player' : 'foe' }];
    S.log = [won ? 'You play Nine-Tail Blaze — 14 damage. Madame Miso bows!'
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
