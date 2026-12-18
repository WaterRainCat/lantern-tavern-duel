// Lantern Tavern Duel — original card pool. Four suits of the night market:
// Lantern (fire & energy), Moon (tricks & draw), Fish (feasts & healing), Star (fate & shields).
export const SUITS = {
  lantern: { name: 'Lantern', glyph: '◆', color: '#ff9d45', soft: '#ffe3c2' },
  moon:    { name: 'Moon',    glyph: '☾', color: '#9db8ff', soft: '#dbe4ff' },
  fish:    { name: 'Fish',    glyph: '≋', color: '#4fd8c4', soft: '#cdf5ee' },
  star:    { name: 'Star',    glyph: '★', color: '#ffd94d', soft: '#fff3c4' },
};

// effect kinds: dmg, shield, heal, draw, steal (dmg+heal), kindle (+next attack), energy, combo handled in engine
export const POOL = [
  { id:'ember',   name:'Ember Paw',      suit:'lantern', cost:1, rarity:'common', art:'paw',    fx:[['dmg',3]],              text:'Deal 3 damage.' },
  { id:'spark',   name:'Spark Skewer',   suit:'lantern', cost:2, rarity:'common', art:'skewer', fx:[['dmg',5]],              text:'Deal 5 damage.' },
  { id:'oil',     name:'Lamp Oil',       suit:'lantern', cost:0, rarity:'common', art:'oil',    fx:[['energy',2]],           text:'Gain 2 energy.' },
  { id:'kindle',  name:'Kindle Wick',suit:'lantern', cost:1, rarity:'rare',   art:'wick',   fx:[['kindle',4],['draw',1]],text:'Next attack +4. Draw 1.' },
  { id:'blaze',   name:'Nine-Tail Blaze',suit:'lantern', cost:4, rarity:'epic',   art:'tails',  fx:[['dmg',10]],             text:'Deal 10 damage.' },
  { id:'peek',    name:'Moonlit Peek',   suit:'moon',    cost:1, rarity:'common', art:'moon',   fx:[['draw',2]],             text:'Draw 2 cards.' },
  { id:'swipe',   name:'Shadow Swipe',   suit:'moon',    cost:2, rarity:'common', art:'claw',   fx:[['dmg',4],['draw',1]],   text:'Deal 4 damage. Draw 1.' },
  { id:'pick',    name:'Pickpocket',     suit:'moon',    cost:2, rarity:'rare',   art:'coin',   fx:[['steal',3]],            text:'Steal 3 life.' },
  { id:'eclipse', name:'Total Eclipse',  suit:'moon',    cost:3, rarity:'epic',   art:'eclipse',fx:[['dmg',6],['draw',2]],   text:'Deal 6 damage. Draw 2.' },
  { id:'snack',   name:'Grilled Mackerel',suit:'fish',   cost:1, rarity:'common', art:'fish',   fx:[['heal',5]],             text:'Heal 5 life.' },
  { id:'bite',    name:'Sardine Bite',   suit:'fish',    cost:1, rarity:'common', art:'bite',   fx:[['dmg',2],['heal',2]],   text:'Deal 2 damage. Heal 2.' },
  { id:'feast',   name:'Tavern Feast',   suit:'fish',    cost:3, rarity:'rare',   art:'feast',  fx:[['heal',9],['draw',1]],  text:'Heal 9 life. Draw 1.' },
  { id:'koi',     name:'Golden Koi',     suit:'fish',    cost:2, rarity:'rare',   art:'koi',    fx:[['steal',4]],            text:'Steal 4 life.' },
  { id:'aegis',   name:'Paper Aegis',    suit:'star',    cost:1, rarity:'common', art:'shield', fx:[['shield',6]],           text:'Gain 6 shield.' },
  { id:'comet',   name:'Comet Tail',     suit:'star',    cost:3, rarity:'rare',   art:'comet',  fx:[['dmg',7]],              text:'Deal 7 damage.' },
  { id:'wish',    name:'Wishing Star',   suit:'star',    cost:2, rarity:'rare',   art:'wish',   fx:[['shield',5],['draw',1]],text:'Gain 5 shield. Draw 1.' },
  { id:'nova',    name:'Tavern Nova',    suit:'star',    cost:5, rarity:'epic',   art:'nova',   fx:[['dmg',8],['shield',6]], text:'Deal 8 damage. Gain 6 shield.' },
  { id:'toast',   name:'Midnight Toast', suit:'star',    cost:2, rarity:'common', art:'toast',  fx:[['heal',3],['energy',1]],text:'Heal 3 life. Gain 1 energy.' },
];

// Deck recipe: commons x3, rares x2, epics x1  ->  42 cards, shuffled by the seeded RNG.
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

// One-line power estimate the AI (and the hint glow) uses to rank a card in context.
export function cardValue(card, me, foe) {
  let v = 0;
  for (const [kind, n] of card.fx) {
    if (kind === 'dmg') v += n * 1.15 + (foe.hp + foe.shield <= n + me.kindle ? 100 : 0);
    if (kind === 'steal') v += n * 2.0 + (foe.hp + foe.shield <= n ? 100 : 0);
    if (kind === 'heal') v += Math.min(n, 30 - me.hp) * (me.hp <= 12 ? 1.3 : 0.75);
    if (kind === 'shield') v += n * (me.hp <= 14 ? 1.0 : 0.7);
    if (kind === 'draw') v += n * 2.4;
    if (kind === 'energy') v += n * 1.6;
    if (kind === 'kindle') v += n * 0.9;
  }
  return v - card.cost * 0.55;
}
