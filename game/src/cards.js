// Lantern Tavern Duel — original card pool. Four suits of the night market:
// Lantern (fire & energy), Moon (tricks & draw), Fish (feasts & healing), Star (fate & shields).
export const SUITS = {
  lantern: { name: 'Lantern', glyph: '◆', color: '#ff9d45', soft: '#ffe3c2' },
  moon:    { name: 'Moon',    glyph: '☾', color: '#9db8ff', soft: '#dbe4ff' },
  fish:    { name: 'Fish',    glyph: '≋', color: '#4fd8c4', soft: '#cdf5ee' },
  star:    { name: 'Star',    glyph: '★', color: '#ffd94d', soft: '#fff3c4' },
};

// effect kinds: dmg, shield, heal, draw, steal (dmg+heal), kindle (+next attack), energy,
// burn [damagePerTurn, turns] (ticks at the victim's turn start, ignores shield;
// the first tick always lands — cleanse only stops the remaining ticks),
// chill [energyPenalty] (drains that much energy at the victim's next turn
// start and stays for that turn), cleanse (removes own burn + chill and
// refunds the energy chill drained this turn). Combo is handled in the engine.
export const POOL = [
  { id:'ember',   name:'Ember Paw',      suit:'lantern', cost:1, rarity:'common', art:'paw',    fx:[['dmg',3]],              text:'Deal 3 damage.' },
  { id:'spark',   name:'Spark Skewer',   suit:'lantern', cost:2, rarity:'common', art:'skewer', fx:[['dmg',5]],              text:'Deal 5 damage.' },
  { id:'oil',     name:'Lamp Oil',       suit:'lantern', cost:0, rarity:'common', art:'oil',    fx:[['energy',2]],           text:'Gain 2 energy.' },
  { id:'kindle',  name:'Kindle Wick',suit:'lantern', cost:1, rarity:'rare',   art:'wick',   fx:[['kindle',4],['draw',1]],text:'Next attack +4. Draw 1.' },
  { id:'blaze',   name:'Nine-Tail Blaze',suit:'lantern', cost:4, rarity:'epic',   art:'tails',  fx:[['dmg',10]],             text:'Deal 10 damage.' },
  { id:'sprite',  name:'Soot Sprite',    suit:'lantern', cost:1, rarity:'common', art:'sprite', fx:[['burn',1,3]],           text:'Burn 1 for 3 turns.' },
  { id:'cinder',  name:'Cinder Whisker', suit:'lantern', cost:2, rarity:'rare',   art:'cinder', fx:[['dmg',2],['burn',2,2]], text:'Deal 2. Burn 2 for 2 turns.' },
  { id:'peek',    name:'Moonlit Peek',   suit:'moon',    cost:1, rarity:'common', art:'moon',   fx:[['draw',2]],             text:'Draw 2 cards.' },
  { id:'swipe',   name:'Shadow Swipe',   suit:'moon',    cost:2, rarity:'common', art:'claw',   fx:[['dmg',4],['draw',1]],   text:'Deal 4 damage. Draw 1.' },
  { id:'pick',    name:'Pickpocket',     suit:'moon',    cost:2, rarity:'rare',   art:'coin',   fx:[['steal',3]],            text:'Steal 3 life.' },
  { id:'eclipse', name:'Total Eclipse',  suit:'moon',    cost:3, rarity:'epic',   art:'eclipse',fx:[['dmg',6],['draw',2]],   text:'Deal 6 damage. Draw 2.' },
  { id:'draft',   name:'Chilly Draft',   suit:'moon',    cost:1, rarity:'common', art:'draft',  fx:[['chill',1],['draw',1]], text:'Chill 1. Draw 1.' },
  { id:'frost',   name:'Moonfrost',      suit:'moon',    cost:2, rarity:'rare',   art:'frost',  fx:[['dmg',2],['chill',2]],  text:'Deal 2 damage. Chill 2.' },
  { id:'snack',   name:'Grilled Mackerel',suit:'fish',   cost:1, rarity:'common', art:'fish',   fx:[['heal',5]],             text:'Heal 5 life.' },
  { id:'bite',    name:'Sardine Bite',   suit:'fish',    cost:1, rarity:'common', art:'bite',   fx:[['dmg',2],['heal',2]],   text:'Deal 2 damage. Heal 2.' },
  { id:'feast',   name:'Tavern Feast',   suit:'fish',    cost:3, rarity:'rare',   art:'feast',  fx:[['heal',9],['draw',1]],  text:'Heal 9 life. Draw 1.' },
  { id:'koi',     name:'Golden Koi',     suit:'fish',    cost:2, rarity:'rare',   art:'koi',    fx:[['steal',4]],            text:'Steal 4 life.' },
  { id:'broth',   name:'Clear Broth',    suit:'fish',    cost:1, rarity:'common', art:'broth',  fx:[['cleanse',1],['heal',4]],text:'Cleanse & refund energy. Heal 4.' },
  { id:'aegis',   name:'Paper Aegis',    suit:'star',    cost:1, rarity:'common', art:'shield', fx:[['shield',6]],           text:'Gain 6 shield.' },
  { id:'comet',   name:'Comet Tail',     suit:'star',    cost:3, rarity:'rare',   art:'comet',  fx:[['dmg',7]],              text:'Deal 7 damage.' },
  { id:'wish',    name:'Wishing Star',   suit:'star',    cost:2, rarity:'rare',   art:'wish',   fx:[['shield',5],['draw',1]],text:'Gain 5 shield. Draw 1.' },
  { id:'nova',    name:'Tavern Nova',    suit:'star',    cost:5, rarity:'epic',   art:'nova',   fx:[['dmg',8],['shield',6]], text:'Deal 8 damage. Gain 6 shield.' },
  { id:'toast',   name:'Midnight Toast', suit:'star',    cost:2, rarity:'common', art:'toast',  fx:[['heal',3],['energy',1]],text:'Heal 3 life. Gain 1 energy.' },
  { id:'aurora',  name:'Aurora Veil',    suit:'star',    cost:2, rarity:'rare',   art:'aurora', fx:[['cleanse',1],['shield',6]],text:'Cleanse & refund energy. +6 shield.' },
];

// Deck recipe: commons x3, rares x2, epics x1  ->  57 cards from the 24-card pool,
// shuffled by the seeded RNG.
export function buildDeck(rng) {
  const deck = [];
  for (const c of POOL) {
    const copies = c.rarity === 'common' ? 3 : c.rarity === 'rare' ? 2 : 1;
    for (let i = 0; i < copies; i++) deck.push({ ...c, uid: c.id + '-' + i + '-' + Math.floor(rng() * 1e9) });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// One-line power estimate the AI uses to rank a card in context. `aggression`
// (hard opponents) weights damage, burn and chill higher; status fields on
// me/foe (burnDmg, burnTurns, chill) make cleanse/burn/chill context-aware.
export function cardValue(card, me, foe, aggression = 1) {
  let v = 0;
  const maxHp = me.maxHp || 30;
  for (const [kind, n, extra] of card.fx) {
    if (kind === 'dmg') v += n * 1.15 * aggression + (foe.hp + foe.shield <= n + (me.kindle || 0) ? 100 : 0);
    if (kind === 'steal') v += n * 2.0 * aggression + (foe.hp + foe.shield <= n ? 100 : 0);
    if (kind === 'heal') v += Math.min(n, maxHp - me.hp) * (me.hp <= 12 ? 1.3 : 0.75);
    if (kind === 'shield') v += n * (me.hp <= 14 ? 1.0 : 0.7);
    if (kind === 'draw') v += n * 2.4;
    if (kind === 'energy') v += n * 1.6;
    if (kind === 'kindle') v += n * 0.9;
    // Burn ignores shield but pays out over turns, so discount it a little;
    // a burn that would finish the foe on its next tick is nearly lethal.
    if (kind === 'burn') v += n * (extra || 1) * 0.95 * aggression +
      (foe.hp <= (foe.burnDmg || 0) + n ? 40 : 0);
    // Denying energy next turn denies roughly a card's worth of tempo.
    if (kind === 'chill') v += n * 2.2 * aggression;
    // Cleanse is worth the remaining burn ticks it stops plus the energy
    // it refunds from this turn's chill drain (chill is still on the victim
    // during their turn, so this value is real, not hypothetical) — and
    // almost nothing when there is nothing to cleanse.
    if (kind === 'cleanse') v += (me.burnDmg || 0) * (me.burnTurns || 0) * 0.95 +
      (me.chillDrained || me.chill || 0) * 2.2 + 0.2;
  }
  return v - card.cost * 0.55;
}

// The three tavern opponents. Difficulty is real: life total, starting shield
// and how well the AI plans (see ai.js) all change, not just the name.
export const OPPONENTS = [
  { id: 'easy',   name: 'Pip the Kitten',   difficulty: 'Easy',   hp: 22, shield: 0,
    blurb: '♥ 22 · plays whatever looks shiny, sometimes stops early.' },
  { id: 'normal', name: 'Madame Miso',      difficulty: 'Normal', hp: 30, shield: 0,
    blurb: '♥ 30 · the keeper herself. Greedy, lethal-first planning.' },
  { id: 'hard',   name: 'General Ginger',   difficulty: 'Hard',   hp: 36, shield: 6,
    blurb: '♥ 36 + 6 shield · aggressive, hunts combos, cleanses on time.' },
];
