# Lantern Tavern Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/WaterRainCat/lantern-tavern-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/WaterRainCat/lantern-tavern-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete, original card game for the make.fun competition **best-card-game-20261218-0000**
("Make the best card game"). Under paper lanterns and a crescent moon, you — the Lantern Cat —
duel the tavern's three cats in a turn-based card battler with burn/chill/cleanse status
effects, an opening hand swap, a full card gallery and a persistent record with achievements.
No libraries, no network, no external assets: plain HTML/CSS/JS with hand-drawn inline SVG
card art and cat portraits, plus tiny WebAudio plucks for sound.

## Choose your opponent

| Opponent | Difficulty | Life | How they play |
| --- | --- | --- | --- |
| Pip the Kitten | Easy | ♥ 22 | Plays whatever looks shiny, sometimes stops early, wastes heals |
| Madame Miso | Normal | ♥ 30 | The keeper herself: greedy, lethal-first whole-turn planning |
| General Ginger | Hard | ♥ 36 + 6 shield | Aggressive weighting, deliberately lines up the 3-card combo, cleanses on time |

Pick on the title screen by clicking, pressing **1–3**, or browsing with **←/→**; the
**Card gallery** button (or **G**, also mid-duel — closing it returns to the duel) shows
all 24 cards grouped by suit before you commit.

## How to play

- You start at **♥ 30 life** with a 5-card hand from a shuffled 57-card deck. Before your
  first play you may **Swap hand** once (button or **S**) to redraw the whole opening hand.
- Each round your **energy** refills and grows (3 → 8). Play any cards you can afford, then
  **End Turn** — your opponent plans its whole turn and plays it out card by card, taunting
  you from its speech bubble as the duel swings.
- **Click** a glowing card, or press **1–8**; **Enter** ends the turn, **←/→** moves the
  highlight, **M** toggles sound, **R** starts a new duel.
- Empty their life before they empty yours. Win and loss screens show the opponent, the
  final life totals, your record, and offer a rematch or a change of opponent.

## Status effects

- **Burn** (◆ BURN n × t turns): at the start of each of the victim's next *t* turns they
  take *n* damage, ignoring shield. Stacks add damage; a fresh burn refreshes the duration.
  Burn can finish a duel before its victim gets to play. The first tick always lands —
  cleanse only stops the remaining ticks.
- **Chill** (☾ CHILL −n): drains *n* energy at the start of the victim's next turn and
  stays on them for that whole turn; whatever isn't cleansed expires as the turn ends.
- **Cleanse**: removes your own burn and chill immediately — and if chill drained your
  energy this turn, cleanse refunds exactly the drained amount, so a chilled player can
  claw their turn back by cleansing early.
- Status badges sit under each life bar, and every tick is written to the battle log.

## The four suits — 24 cards

| Suit | Glyph | Identity |
| --- | --- | --- |
| Lantern | ◆ | Fire & energy: Ember Paw, Spark Skewer, Lamp Oil, Kindle Wick, Nine-Tail Blaze, **Soot Sprite** (burn 1×3), **Cinder Whisker** (2 dmg + burn 2×2) |
| Moon | ☾ | Tricks & draw: Moonlit Peek, Shadow Swipe, Pickpocket, Total Eclipse, **Chilly Draft** (chill 1, draw 1), **Moonfrost** (2 dmg + chill 2) |
| Fish | ≋ | Feasts & healing: Grilled Mackerel, Sardine Bite, Tavern Feast, Golden Koi (steal life), **Clear Broth** (cleanse + heal 4) |
| Star | ★ | Fate & shields: Paper Aegis, Comet Tail, Wishing Star, Tavern Nova, Midnight Toast, **Aurora Veil** (cleanse + 6 shield) |

24 original cards in common / rare / epic rarities (3 / 2 / 1 copies per deck). Effects include
damage, shield (absorbs damage first), healing, card draw, life steal, energy gain,
**kindling** (your next attack deals bonus damage), burn, chill and cleanse.

## Record & achievements

Wins, losses, current streak and best streak persist in `localStorage`, shown on the title
and end screens. Four achievements — **First Lantern** (first win), **Triple Toast** (land a
3-card combo), **Hot Streak** (3 wins in a row) and **General Toppled** (beat Hard) — pop a
toast when unlocked and are marked on the end screen.

## Rules in brief

- Hand limit 8; you draw 1 card at the start of your turn (the foe doesn't draw on round 1 —
  you didn't either). An empty deck reshuffles its discard pile.
- **Tavern combo:** the third card you play in one turn deals +2 bonus damage.
- Shield persists between turns until damage chews through it; healing caps at max life.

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
- `game/src/cards.js` — the 24-card pool, opponents, deck recipe, card valuation
- `game/src/ai.js` — the three opponents' turn planners and taunts
- `game/src/render.js` — DOM cards, inline SVG art, cat portraits, life/energy bars, status badges
- `game/src/main.js` — engine, status effects, input, sound, record/achievements, screenshot states
- `screenshots/` — title (opponent select + gallery entry), mid-duel table (burn/chill badges,
  combo hint), win and loss screens with the record
