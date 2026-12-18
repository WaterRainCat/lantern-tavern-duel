// The tavern brains. Every opponent plans its whole turn up front, but how
// well differs by difficulty:
//   easy   (Pip)    — picks near-randomly among affordable cards, often stops
//                     after a card or two, wastes heals/cleanses.
//   normal (Miso)   — greedy: lethal first, survival when hurt, best value line.
//   hard   (Ginger) — greedy with aggression weighting, deliberately lines up
//                     the 3-card combo, and values burn/chill/cleanse timing.
import { cardValue } from './cards.js';

export function planTurn(state, who, rng = Math.random, difficulty = 'normal') {
  const me = state[who], foe = state[who === 'player' ? 'foe' : 'player'];
  const aggression = difficulty === 'hard' ? 1.35 : 1;
  // Simulate on light copies so planning never mutates the real game.
  const simMe = { ...me, hand: [...me.hand] };
  // Planning happens on our own turn, after chill already drained energy at
  // turn start — so any chill still on us is refundable by a cleanse.
  simMe.chillDrained = simMe.chillDrained || simMe.chill || 0;
  simMe.kindle = simMe.kindle || 0; simMe.shield = simMe.shield || 0;
  simMe.burnDmg = simMe.burnDmg || 0; simMe.burnTurns = simMe.burnTurns || 0;
  simMe.chill = simMe.chill || 0;
  const simFoe = { hp: foe.hp, shield: foe.shield,
                   burnDmg: foe.burnDmg || 0, burnTurns: foe.burnTurns || 0, chill: foe.chill || 0 };
  const plan = [];
  let guard = 0;
  while (guard++ < 12) {
    const affordable = simMe.hand.filter(c => c.cost <= simMe.energy);
    if (!affordable.length) break;
    // Pip gets distracted: after two cards she may just end her turn.
    if (difficulty === 'easy' && plan.length >= 2 && rng() < 0.45) break;
    affordable.sort((a, b) =>
      cardValue(b, simMe, simFoe, aggression) - cardValue(a, simMe, simFoe, aggression));
    let pick = affordable[0];
    if (difficulty === 'easy') {
      // Shiny-card syndrome: usually not the best card, sometimes the worst.
      const idx = Math.min(affordable.length - 1, Math.floor(rng() * rng() * affordable.length));
      pick = affordable[idx];
    }
    if (difficulty === 'hard' && plan.length === 2) {
      // Combo hunt: the third card stings for +2, so prefer the cheapest
      // playable card that still does something useful to trigger it.
      const comboPick = [...affordable].sort((a, b) => a.cost - b.cost)
        .find(c => cardValue(c, simMe, simFoe, aggression) > 0.5);
      if (comboPick) pick = comboPick;
    }
    // Don't waste a heal/cleanse at (near-)full life with no status to clear
    // (Pip does it anyway). Unconditional for normal/hard: even as the only
    // card in hand, a useless heal is worth more held for a later turn.
    const onlyHeal = pick.fx.every(([k]) => k === 'heal' || k === 'cleanse');
    if (difficulty !== 'easy' && onlyHeal && simMe.hp >= (simMe.maxHp || 30) - 3 &&
        !(simMe.burnDmg || simMe.chill)) break;
    // A cleanse with nothing to cleanse and no other effect is a dead card:
    // normal/hard hold it for later instead of burning it.
    if (difficulty !== 'easy' && pick.fx.some(([k]) => k === 'cleanse') &&
        !(simMe.burnDmg || simMe.chill) &&
        pick.fx.every(([k]) => k === 'cleanse' || k === 'heal')) break;
    plan.push(pick.uid);
    simMe.hand = simMe.hand.filter(c => c.uid !== pick.uid);
    simMe.energy -= pick.cost;
    for (const [kind, n, extra] of pick.fx) {
      if (kind === 'dmg' || kind === 'steal') {
        // Only a real attack consumes kindle; steal leaves it lit (as the
        // engine does), so a kindled attack can still follow a steal.
        const total = n + (kind === 'dmg' ? simMe.kindle : 0);
        if (kind === 'dmg') simMe.kindle = 0;
        const blocked = Math.min(simFoe.shield, total);
        simFoe.shield -= blocked; simFoe.hp -= total - blocked;
        if (kind === 'steal') simMe.hp = Math.min(simMe.maxHp || 30, simMe.hp + n);
      }
      if (kind === 'heal') simMe.hp = Math.min(simMe.maxHp || 30, simMe.hp + n);
      if (kind === 'shield') simMe.shield += n;
      if (kind === 'energy') simMe.energy += n;
      if (kind === 'kindle') simMe.kindle += n;
      if (kind === 'burn') { simFoe.burnDmg += n;
        simFoe.burnTurns = Math.max(simFoe.burnTurns, extra || 1); }
      if (kind === 'chill') simFoe.chill += n;
      if (kind === 'cleanse') { // refunds this turn's drained chill energy,
        simMe.energy += simMe.chillDrained || 0; // exactly as the engine does
        simMe.burnDmg = 0; simMe.burnTurns = 0; simMe.chill = 0; simMe.chillDrained = 0; }
      if (kind === 'draw') simMe.energy += 0; // drawn cards are a bonus, not planned
    }
    if (plan.length === 3) { // simulated combo sting, so lethal lines are seen
      const blocked = Math.min(simFoe.shield, 2);
      simFoe.shield -= blocked; simFoe.hp -= 2 - blocked;
    }
    if (simFoe.hp <= 0) break;
  }
  return plan;
}

// A taunt for the speech bubble, chosen by opponent and how the duel is going.
export function taunt(state, rng) {
  const { player, foe } = state;
  const id = state.opponent ? state.opponent.id : 'normal';
  const book = {
    easy: {
      losing: ['Hey! That card was my favourite…', 'I still have the shiny one!'],
      winning: ['Hee! Did you see that?', 'Pip wins! Pip wins! …almost.'],
      behind: ['No fair, your cards are bigger.', 'Wait, which one is the good one?'],
      ahead: ['I practised this with a ball of yarn.', 'More fish snacks if I win, right?'],
    },
    hard: {
      losing: ['A scratch. The Watch does not fold.', 'You fight well. It will not matter.'],
      winning: ['The lanterns answer to me tonight.', 'Surrender the table, stray.'],
      behind: ['A tactical retreat. Observe.', 'Ginger always collects.'],
      ahead: ['Your move was noted. And priced.', 'Discipline beats luck, cat.'],
    },
    normal: {
      losing: ['My whiskers… still, the night is young.', 'You play boldly for a kitten.'],
      winning: ['One more sip, then I finish this.', 'The lanterns dim for you, dear.'],
      behind: ['Hmph. A lucky draw, surely.', 'I have nine lives. Spend yours wisely.'],
      ahead: ['The house always purrs last.', 'Care for another round?', 'I invented this game, you know.'],
    },
  };
  const b = book[id] || book.normal;
  const lines =
    foe.hp <= 8 ? b.losing :
    player.hp <= 8 ? b.winning :
    foe.hp < player.hp ? b.behind : b.ahead;
  return lines[Math.floor(rng() * lines.length)];
}
