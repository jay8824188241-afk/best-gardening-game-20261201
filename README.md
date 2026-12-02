# best-gardening-game-20261201

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/jay8824188241-afk/best-gardening-game-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/jay8824188241-afk/best-gardening-game-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**Sunpatch Hollow** — a cozy gardening game of seeds, seasons and second helpings. Plant five crops that pay off on different schedules, keep their soil moist with the watering can in hand, harvest into the basket, sell at seasonal prices, finish garden goals, and shine at the year-end Harvest Festival.

![Sunpatch Hollow in summer: beds at every growth stage, watering can in hand, seed and harvest inventory, season calendar](screenshots/1-garden.jpg)

## How to play

- **Plant** — pick a seed from the Seed Pouch (click a row, or keys `1`–`5`), then click a bed plot or press `Space` at the cursor plot. Crops grow through five visible stages: Seed → Sprout → Growing → Budding → Ripe.
- **Water** — the watering can is your tool in hand (`Q` or the tool card). Soil moisture carries overnight and dries by season and weather; thirsty plots (red `!`) barely grow. The can holds 8 waterings — refill it free at the well (`F`).
- **Harvest & sell** — pick crops when the gold RIPE tag sparkles (`E` for the basket tool). Tomatoes regrow once. Sell from the Harvest Basket at today's prices: a crop's favourite season pays +30%, and winter scarcity lifts everything +20%.
- **Plan by the calendar** — the season calendar across the top shows the 28-day year (Spring, Summer, Autumn, Winter — 7 days each), today ringed, and tomorrow's weather forecast. Pip Radishes race in spring (2 days), Moon Pumpkins are a slow autumn bet (6 days, 58c), hardy Amber Carrots barely mind the cold.
- **End the day** — `N` or the End Day button. Overnight, watered crops grow, soil dries or soaks up rain, fallow plots recover fertility, prices drift, and a summary reports exactly what changed. After day 28 the Harvest Festival grades your year (S–D) — then keep growing into Year 2 or restart.
- **Goals & upgrades** — finish garden goals for coin bonuses; spend coins on a Big Can (14 waterings, splashes neighbours), a Sprinkler (top row watered each morning), or Rich Soil.
- **Controls** — mouse, or arrows/WASD to move the plot cursor + `Space` to use the tool in hand. `Tab` cycles tools, `P` pauses, `M` mutes the WebAudio sounds, `R` (twice) restarts.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. The game is static files under `game/` with no build step, no dependencies and no network requests — any static file server works too. `?seed=N` fixes the weather and prices; `?shot=garden|title|harvest|festival&seed=N` stages the screenshot scenes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=d1n6bjq8&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
