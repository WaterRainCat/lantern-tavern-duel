# Lantern Tavern Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/WaterRainCat/lantern-tavern-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/WaterRainCat/lantern-tavern-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete, original card game for the make.fun competition **best-card-game-20261218-0000**
("Make the best card game"). Under paper lanterns and a crescent moon, you — the Lantern Cat —
duel **Madame Miso**, keeper of the tavern, in a turn-based card battler. No libraries, no
network, no external assets: plain HTML/CSS/JS with hand-drawn inline SVG card art and cat
portraits, plus tiny WebAudio plucks for sound.

## How to play

- Both cats start at **♥ 30 life** with a 5-card hand from a shuffled 42-card deck.
- Each round your **energy** refills and grows (3 → 8). Play any cards you can afford, then
  **End Turn** — Madame Miso plans her whole turn (lethal first, survival when hurt, then the
  best damage line) and plays it out card by card.
- **Click** a glowing card, or press **1–7**; **Enter** ends the turn, **←/→** moves the
  highlight, **M** toggles sound, **R** starts a new duel.
- Empty her life before she empties yours. Win and loss screens offer an instant rematch.

## The four suits

| Suit | Glyph | Identity |
| --- | --- | --- |
| Lantern | ◆ | Fire & energy: Ember Paw, Lamp Oil, Kindle Wick, Nine-Tail Blaze |
| Moon | ☾ | Tricks & draw: Moonlit Peek, Shadow Swipe, Pickpocket, Total Eclipse |
| Fish | ≋ | Feasts & healing: Grilled Mackerel, Tavern Feast, Golden Koi (steal life) |
| Star | ★ | Fate & shields: Paper Aegis, Comet Tail, Wishing Star, Tavern Nova |

18 original cards in common / rare / epic rarities (3 / 2 / 1 copies per deck). Effects include
damage, shield (absorbs damage first), healing, card draw, life steal, energy gain and
**kindling** — your next attack deals bonus damage.

## Rules in brief

- Hand limit 8; you draw 1 card at the start of your turn. An empty deck reshuffles its discard pile.
- **Tavern combo:** the third card you play in one turn deals +2 bonus damage.
- Shield persists between turns until damage chews through it; healing caps at 30.
- Madame Miso taunts you from her speech bubble as the duel swings.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or just open `game/index.html` in desktop Chrome — it plays fully offline.
Deterministic states for screenshots: `?seed=42`, `?shot=title|play|win|loss&seed=1`
(see `shots.json`). Build the make.fun dossier with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/index.html` — table, lanterns, overlays (all CSS, no assets)
- `game/src/cards.js` — the 18-card pool, deck recipe, card valuation
- `game/src/ai.js` — Madame Miso's turn planner and taunts
- `game/src/render.js` — DOM cards, inline SVG art, cat portraits, life/energy bars
- `game/src/main.js` — engine, input, sound, screenshot states
- `screenshots/` — title, mid-duel table (both hands), win and loss screens
