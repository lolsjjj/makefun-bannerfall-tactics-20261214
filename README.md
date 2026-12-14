# Bannerfall — 8 Maps, 12 Unit Kinds, 20 Skills, Terrain That Fights Back

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lolsjjj/makefun-bannerfall-tactics-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lolsjjj/makefun-bannerfall-tactics-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics campaign in the browser. Lead the Azure Banner
through **8 hand-built maps** (a broken ford, a pinewood ambush, a contested
keep, a poison mire, an ember crack, two bridges, a hollow court and the final
Bannerfall) against a crimson enemy force with its own AI.

## What's inside

- **12 unit kinds** — Knight, Archer, Ember Mage, Cleric, Rogue, Paladin,
  Warlock, Druid, Lancer, Alchemist, Bard, Warden — each with distinct HP,
  ATK, DEF, movement, attack range and speed.
- **20 skills** with cooldowns: 3×3 AoE blasts (Ember Orb, Arrow Volley,
  Flask Bomb, Frost Nova), heals, shields, a war anthem that buffs nearby
  allies, poison hexes, root snares that stun, soul drain and more.
- **10 terrains that fight back** — pine forest +2 DEF, hills +2 ATK, banner
  forts that heal whoever holds them, mire that poisons, ember cracks that
  burn, rivers and crags that block movement, bridges and old roads.
- **Initiative turn order**: units act one by one in speed order, shown live
  in the turn-order panel with HP and SPD.
- Dijkstra movement over terrain costs, attack-range highlighting,
  counterattacks, status effects (poison / stun / buffs / shields), damage
  floaters, a battle log, score and kill tracking, and win/lose end states
  with campaign progression across all 8 maps.
- Enemy AI that heals its wounded, buffs and shields itself, seeks defensive
  terrain, drops AoE skills on clustered heroes and focus-fires the weakest.

## How to play

- **Mouse**: click a blue tile to move, a red foe to strike, skill buttons to
  cast, Wait to end the unit's turn.
- **Keyboard**: arrows/WASD move the cursor, Enter confirms, Q/E cast the
  active unit's two skills, Space waits, Esc cancels, R restarts the map,
  N advances after victory.
- Defeat every crimson unit to win the map; lose all azure heroes and the
  banner falls.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static HTTP server. Deterministic
screenshot scenes: `?shot=cover|battle|skill|victory&seed=1`.

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`$MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json`.

MIT licensed. All art is drawn in code; all names are original.
