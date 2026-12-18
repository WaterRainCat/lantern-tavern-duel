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

// Cat portraits: Madame Miso (cream, plum kimono collar, hairpin) and the player (ink-blue, scarf).
export function catSVG(who) {
  const fur = who === 'foe' ? '#f3e2c7' : '#33415e';
  const dark = who === 'foe' ? '#c9a06b' : '#1d2740';
  const cloth = who === 'foe' ? '#7a2e5a' : '#c4502e';
  const eye = who === 'foe' ? '#5a2e6e' : '#ffd94d';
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
    ${who === 'foe'
      ? '<circle cx="94" cy="22" r="7" fill="#ffd94d"/><path d="M94 29 v14" stroke="#ffd94d" stroke-width="3"/><circle cx="94" cy="47" r="4" fill="#ff7d9c"/>'
      : '<circle cx="26" cy="96" r="6" fill="#ffd94d"/><path d="M26 90 q-8-6-4-14" stroke="#ffd94d" stroke-width="3" fill="none"/>'}
  </svg>`;
}

export function hearts(hp, shield) {
  const pct = Math.max(0, Math.min(100, hp / 30 * 100));
  return `<div class="lifebar"><div class="lifefill" style="width:${pct}%"></div>
    <span class="lifenum">♥ ${hp} / 30</span>${shield > 0 ? `<span class="shieldnum">SHIELD ${shield}</span>` : ''}</div>`;
}

export function energyOrbs(energy, cap) {
  let out = '';
  for (let i = 0; i < Math.max(cap, energy); i++)
    out += `<i class="orb${i < energy ? ' on' : ''}"></i>`;
  return `<span class="orbs" title="Energy">${out}</span><b class="energynum">${energy}</b>`;
}
