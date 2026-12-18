// Madame Miso's brain: a greedy tavern regular. She plans her whole turn up front,
// preferring lethal, then survival when hurt, then the best damage-per-energy line.
import { cardValue } from './cards.js';

export function planTurn(state, who) {
  const me = state[who], foe = state[who === 'player' ? 'foe' : 'player'];
  // Simulate on light copies so planning never mutates the real game.
  const simMe = { ...me, hand: [...me.hand] };
  const simFoe = { hp: foe.hp, shield: foe.shield };
  const plan = [];
  let guard = 0;
  while (guard++ < 12) {
    const affordable = simMe.hand.filter(c => c.cost <= simMe.energy);
    if (!affordable.length) break;
    affordable.sort((a, b) => cardValue(b, simMe, simFoe) - cardValue(a, simMe, simFoe));
    const pick = affordable[0];
    // Don't waste a big heal at full life or a kindle with no attack left to follow it.
    const onlyHeal = pick.fx.every(([k]) => k === 'heal');
    if (onlyHeal && simMe.hp >= 27 && plan.length) break;
    plan.push(pick.uid);
    simMe.hand = simMe.hand.filter(c => c.uid !== pick.uid);
    simMe.energy -= pick.cost;
    for (const [kind, n] of pick.fx) {
      if (kind === 'dmg' || kind === 'steal') {
        const total = n + (kind === 'dmg' ? simMe.kindle : 0);
        simMe.kindle = 0;
        const blocked = Math.min(simFoe.shield, total);
        simFoe.shield -= blocked; simFoe.hp -= total - blocked;
        if (kind === 'steal') simMe.hp = Math.min(30, simMe.hp + n);
      }
      if (kind === 'heal') simMe.hp = Math.min(30, simMe.hp + n);
      if (kind === 'shield') simMe.shield += n;
      if (kind === 'energy') simMe.energy += n;
      if (kind === 'kindle') simMe.kindle += n;
      if (kind === 'draw') simMe.energy += 0; // drawn cards are a bonus, not planned
    }
    if (simFoe.hp <= 0) break;
  }
  return plan;
}

// A taunt for the speech bubble, chosen by how the duel is going.
export function taunt(state, rng) {
  const { player, foe } = state;
  const lines =
    foe.hp <= 8 ? ['My whiskers… still, the night is young.', 'You play boldly for a kitten.'] :
    player.hp <= 8 ? ['One more sip, then I finish this.', 'The lanterns dim for you, dear.'] :
    foe.hp < player.hp ? ['Hmph. A lucky draw, surely.', 'I have nine lives. Spend yours wisely.'] :
    ['The house always purrs last.', 'Care for another round?', 'I invented this game, you know.'];
  return lines[Math.floor(rng() * lines.length)];
}
