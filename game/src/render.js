// Rendering: DOM cards with inline SVG art, cat portraits, lantern-lit table dressing.
import { SUITS } from './cards.js';

const ART = {
  paw:'<circle cx="50" cy="62" r="17"/><circle cx="28" cy="40" r="9"/><circle cx="46" cy="31" r="9"/><circle cx="64" cy="31" r="9"/><circle cx="79" cy="42" r="9"/>',
  skewer:'<path d="M25 82 L72 28" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="38" cy="66" r="11"/><circle cx="52" cy="52" r="11"/><circle cx="66" cy="38" r="11"/>',
  oil:'<path d="M42 22 h16 v10 l6 10 v40 a8 8 0 0 1 -8 8 h-12 a8 8 0 0 1 -8 -8 v-40 l6-10z"/><path d="M50 58 q10 12 0 20 q-10-8 0-20"/>',
  wick:'<path d="M50 12 q20 24 8 42 q-6 10-16 4 q-14-8-4-26 q4-8 12-20z"/><rect x="30" y="66" width="40" height="22" rx="4"/>',
  tails:'<path d="M50 88 q-34-6-30-40 q2-16 14-22 q-4 22 8 30 q-2-26 8-40 q8 16 6 34 q10-10 12-28 q12 14 8 34 q12-8 12-24 q12 20-6 40 q-12 14-32 16z"/>',
  moon:'<path d="M68 14 a40 40 0 1 0 18 58 a32 32 0 1 1-18-58z"/><circle cx="76" cy="30" r="5"/>',
  claw:'<path d="M28 16 q6 34-8 58 q22-16 24-52z"/><path d="M52 12 q8 36-6 64 q24-18 24-58z"/><path d="M76 16 q6 32-8 54 q20-14 22-48z"/>',
  coin:'<circle cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="24" fill="none" stroke-width="4"/><path d="M50 36 v28 M40 44 q10-8 20 0 q-10 8-20 0"/>',
  eclipse:'<circle cx="50" cy="50" r="26" fill="#1b2340"/><circle cx="50" cy="50" r="34" fill="none" stroke-width="7"/><path d="M50 4 v12 M50 84 v12 M4 50 h12 M84 50 h12 M17 17 l8 8 M75 75 l8 8 M83 17 l-8 8 M25 75 l-8 8" stroke-width="5" stroke-linecap="round"/>',
  fish:'<path d="M12 52 q26-28 52-16 q14 7 24 16 q-10 9-24 16 q-26 12-52-16z"/><path d="M12 52 L4 34 M12 52 L4 70" stroke-width="6" stroke-linecap="round"/><circle cx="72" cy="47" r="4" fill="#122"/>',
  bite:'<path d="M14 54 q24-26 50-15 q14 6 24 15 q-10 9-24 15 q-26 11-50-15z"/><circle cx="30" cy="38" r="9" fill="#fff8ea"/><circle cx="44" cy="34" r="8" fill="#fff8ea"/><circle cx="74" cy="49" r="4" fill="#122"/>',
  feast:'<ellipse cx="50" cy="66" rx="38" ry="12"/><path d="M22 62 a28 20 0 0 1 56 0z"/><circle cx="50" cy="36" r="6"/><path d="M30 24 q4-8 0-14 M50 22 q4-8 0-14 M70 24 q4-8 0-14" fill="none" stroke-width="4" stroke-linecap="round"/>',
  koi:'<path d="M20 78 q30-8 44-34 q8-16 4-34 q16 12 14 32 q-2 26-28 40 q-18 10-34-4z"/><circle cx="66" cy="30" r="4" fill="#122"/><circle cx="48" cy="52" r="8" fill="#fff8ea" opacity=".65"/>',
  shield:'<path d="M50 8 l32 10 v26 q0 30-32 46 q-32-16-32-46 v-26z"/><path d="M50 20 l20 6 v18 q0 20-20 32 q-20-12-20-32 v-18z" fill="#fff8ea" opacity=".55"/>',
  comet:'<circle cx="70" cy="32" r="15"/><path d="M60 42 L16 84 M70 46 L34 86 M54 32 L14 58" stroke-width="6" stroke-linecap="round"/>',
  wish:'<path d="M50 8 l11 28 30 2-23 19 7 29-25-16-25 16 7-29-23-19 30-2z"/>',
  nova:'<path d="M50 2 l7 34 30-18-18 30 34 7-34 7 18 30-30-18-7 34-7-34-30 18 18-30-34-7 34-7-18-30 30 18z"/>',
  toast:'<path d="M34 34 h34 l-5 52 a6 6 0 0 1-6 5 h-12 a6 6 0 0 1-6-5z"/><path d="M34 34 q-8-16 8-18 q4-10 14-6 q14-2 14 12 q10 4 4 12z"/><circle cx="46" cy="56" r="4" fill="#fff8ea"/><circle cx="58" cy="70" r="4" fill="#fff8ea"/>',
  sprite:'<path d="M50 10 q16 20 10 36 q-4 12-16 10 q-14-2-12-18 q2-12 18-28z"/><circle cx="44" cy="44" r="3.4" fill="#122"/><circle cx="58" cy="44" r="3.4" fill="#122"/><path d="M34 70 q16 10 32 0 l-4 16 h-24z"/>',
  cinder:'<path d="M22 78 q28-4 40-26 q8-14 4-30 q16 10 14 30 q-2 24-28 34 q-18 6-30-8z"/><path d="M30 82 q18-2 28-16" fill="none" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="34" r="4" fill="#fff3c4"/>',
  draft:'<path d="M14 34 q30-14 52-4 q16 7 8 20 q-7 11-22 4 M10 58 q34-12 58-2 q14 6 6 18 q-7 10-20 3 M22 82 q24-8 42-2" fill="none" stroke-width="6" stroke-linecap="round"/>',
  frost:'<path d="M50 6 v88 M14 26 l72 48 M86 26 L14 74" stroke-width="6" stroke-linecap="round"/><path d="M50 6 l-10 12 M50 6 l10 12 M50 94 l-10-12 M50 94 l10-12" fill="none" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="50" r="9"/>',
  broth:'<path d="M16 48 h68 q-4 34-34 34 q-30 0-34-34z"/><ellipse cx="50" cy="48" rx="34" ry="8" fill="#fff8ea" opacity=".7"/><path d="M36 32 q4-8 0-14 M52 32 q4-8 0-14 M66 32 q4-8 0-14" fill="none" stroke-width="4" stroke-linecap="round"/>',
  aurora:'<path d="M8 30 q22-18 42-6 q22 12 42-4 l-4 22 q-20 14-40 2 q-20-12-36 2z" opacity=".85"/><path d="M14 62 q20-14 38-4 q18 10 36-2 l-3 16 q-18 12-36 2 q-18-10-32 2z" opacity=".55"/><path d="M50 78 l3 8 8 1-6 5 2 8-7-5-7 5 2-8-6-5 8-1z"/>',
};

export function cardHTML(card, opts = {}) {
  const s = SUITS[card.suit];
  const pips = Array.from({ length: 5 }, (_, i) =>
    `<i class="pip${i < card.cost ? ' on' : ''}"></i>`).join('');
  const key = opts.key ? `<span class="keyhint">${opts.key}</span>` : '';
  return `<div class="card rarity-${card.rarity}${opts.cls ? ' ' + opts.cls : ''}" data-uid="${card.uid}"
      style="--suit:${s.color};--soft:${s.soft}" ${opts.attrs || ''} role="button" aria-label="${card.name}, cost ${card.cost}. ${card.text}">
    <div class="card-top"><span class="cost" title="Energy cost">${card.cost}</span>
      <span class="card-name">${card.name}</span><span class="suit-glyph">${s.glyph}</span></div>
    <div class="card-art"><svg viewBox="0 0 100 100" fill="${s.color}" stroke="${s.color}">${ART[card.art] || ART.wish}</svg></div>
    <div class="card-suit">${s.name} · ${card.rarity}</div>
    <div class="card-text">${card.text}</div>
    <div class="pips">${pips}</div>${key}</div>`;
}

export function cardBackHTML(cls = '') {
  return `<div class="card back ${cls}"><div class="back-moon">☾</div><div class="back-name">LANTERN<br>TAVERN</div></div>`;
}

// Cat portraits: the player (ink-blue, scarf) and one per opponent —
// Pip (small, ginger-cream, bell), Madame Miso (cream, plum collar, hairpin),
// General Ginger (dark ginger, teal Watch coat, star badge).
const CAT_LOOKS = {
  player: { fur: '#33415e', dark: '#1d2740', cloth: '#c4502e', eye: '#ffd94d' },
  easy:   { fur: '#f7d9a8', dark: '#d99a4e', cloth: '#2e7d6b', eye: '#2e6e4a' },
  normal: { fur: '#f3e2c7', dark: '#c9a06b', cloth: '#7a2e5a', eye: '#5a2e6e' },
  hard:   { fur: '#b06a34', dark: '#6e3c16', cloth: '#1f4a5c', eye: '#ff9d45' },
};
export function catSVG(who, variant = 'normal') {
  const look = who === 'foe' ? (CAT_LOOKS[variant] || CAT_LOOKS.normal) : CAT_LOOKS.player;
  const { fur, dark, cloth, eye } = look;
  return `<svg viewBox="0 0 120 120" class="cat-svg" aria-hidden="true">
    <path d="M28 44 L22 12 L50 30 Z" fill="${fur}"/><path d="M92 44 L98 12 L70 30 Z" fill="${fur}"/>
    <path d="M31 38 L28 20 L44 31 Z" fill="#e89bb4"/><path d="M89 38 L92 20 L76 31 Z" fill="#e89bb4"/>
    <ellipse cx="60" cy="62" rx="40" ry="36" fill="${fur}"/>
    <path d="M34 40 q6-8 14-6 M72 34 q8-2 14 6" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="45" cy="60" rx="5" ry="7" fill="${eye}"/><ellipse cx="75" cy="60" rx="5" ry="7" fill="${eye}"/>
    <circle cx="45" cy="60" r="2.4" fill="#14100e"/><circle cx="75" cy="60" r="2.4" fill="#14100e"/>
    <path d="M56 72 h8 l-4 5z" fill="#d96a7e"/>
    <path d="M60 77 q0 6-8 6 M60 77 q0 6 8 6" stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M14 66 h24 M18 78 l22-4 M106 66 H82 M102 78 L80 74" stroke="${dark}" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>
    <path d="M28 120 q6-24 32-24 q26 0 32 24z" fill="${cloth}"/>
    <path d="M46 98 L60 112 L74 98 L68 94 L60 103 L52 94z" fill="#fff3d6"/>
    ${who !== 'foe'
      ? '<circle cx="26" cy="96" r="6" fill="#ffd94d"/><path d="M26 90 q-8-6-4-14" stroke="#ffd94d" stroke-width="3" fill="none"/>'
      : variant === 'easy'
      ? '<circle cx="60" cy="104" r="7" fill="#ffd94d"/><path d="M54 102 h12" stroke="#a86a14" stroke-width="2.4"/>'
      : variant === 'hard'
      ? '<path d="M84 88 l3.4 7 7.6 1-5.5 5.3 1.3 7.5-6.8-3.6-6.8 3.6 1.3-7.5-5.5-5.3 7.6-1z" fill="#ffd94d"/><path d="M36 40 l14 6 M50 46 l-4 8" stroke="#6e3c16" stroke-width="3.4" stroke-linecap="round"/>'
      : '<circle cx="94" cy="22" r="7" fill="#ffd94d"/><path d="M94 29 v14" stroke="#ffd94d" stroke-width="3"/><circle cx="94" cy="47" r="4" fill="#ff7d9c"/>'}
  </svg>`;
}

export function hearts(hp, shield, maxHp = 30) {
  const pct = Math.max(0, Math.min(100, hp / maxHp * 100));
  return `<div class="lifebar"><div class="lifefill${hp > 0 && hp <= 8 ? ' low' : ''}" style="width:${pct}%"></div>
    <span class="lifenum">♥ ${Math.max(0, hp)} / ${maxHp}</span>${shield > 0 ? `<span class="shieldnum">SHIELD ${shield}</span>` : ''}</div>`;
}

// Status badges under a life bar: burn stacks + remaining turns, chill penalty.
export function statusBadges(p) {
  const bits = [];
  if (p.burnDmg > 0 && p.burnTurns > 0)
    bits.push(`<span class="badge burn" title="Burn: takes ${p.burnDmg} damage at the start of each of its next ${p.burnTurns} turns, ignoring shield">◆ BURN ${p.burnDmg} × ${p.burnTurns} turn${p.burnTurns > 1 ? 's' : ''}</span>`);
  if (p.chill > 0)
    bits.push(`<span class="badge chill" title="Chill: drains ${p.chill} energy at its next turn start (or already did this turn) — cleanse that turn refunds it">☾ CHILL −${p.chill} · 1 turn</span>`);
  if (p.kindle > 0)
    bits.push(`<span class="badge kindle" title="Next attack deals +${p.kindle} damage">◆ KINDLED +${p.kindle}</span>`);
  return bits.join(' ');
}

export function energyOrbs(energy, cap) {
  let out = '';
  for (let i = 0; i < Math.max(cap, energy); i++)
    out += `<i class="orb${i < energy ? ' on' : ''}"></i>`;
  return `<span class="energy-label">ENERGY</span><span class="orbs" title="Energy — spend it to play cards">${out}</span><b class="energynum">${energy}</b>`;
}
