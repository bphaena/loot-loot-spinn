# Checklist

Status of every design item in `GAME_BRIEF.md`. Statuses: **not started / in progress / done**.
"In progress" means part of it is in the game and the rest is scheduled for a later milestone.

## Design items

| Item | What | Status | Notes |
|---|---|---|---|
| D1 | Dungeon climb, floor by floor | done | 10 floors: fights 1-4, safe floor 5, fights 6-9, Ballers Club 10 |
| D2 | Sin-industry floor themes | in progress | Casino floors, rest floor, boss rooms and the Ballers Club done; theme system in place. Bars, strip clubs, meth labs: Milestone 8 |
| D3 | Bathroom safe rooms, up to two, Pac-Man wrap | done | |
| D4 | Security always outside a bathroom | done | |
| D5 | Between-floors area / multiplayer hub | in progress | The Ballers Club (floor 10) is a single-player end-game hub with gear slots, cashier and blackjack. Online hub and the #1-player wager: Milestone 7. Q1 is answered (see brief) |
| D6 | Fight, then spin for prizes and chips | in progress | Loot is weapons for now; separate power-up items not yet |
| D7 | Slot machines and plinko replace barrels | in progress | Gear slot machines done. Plinko is now defined (drop gun parts, risk slider): Update D in `docs/ROADMAP.md` |
| D8 | Save up for jackpots | done | Jackpot meter |
| D9 | Games in safe rooms | in progress | Gear slot machine in each bathroom; blackjack on the rest floor and in the Ballers Club. More games: Milestone 3 |
| D10 | Game-themed fights on floors | not started | Becomes game-themed side rooms behind doors: Update B |
| D11 | Themed-clear buffs (21 shots on blackjack…) | not started | Update B. Shots per run are already counted |
| D12 | Casino people, levels, random spawns, distinct behaviour | done | Changed by owner: enemies are placed randomly but are finite, nothing respawns |
| D13 | Enemy roster | in progress | Old Timer, Drunk, Card Shark, Cocktail Waitress, High Roller, bachelor party + Groom, Security done. Bachelorettes + bride, Fremont performers, more: Milestone 5 |
| D14 | Kenny — Gambler | done | Default Q2 |
| D15 | Slick — Counter | done | Focus: absorb shots into a count, spend on a burst or a heal; shrinking duration, miss penalty, security on overuse |
| D16 | Jimmy — Addict | done | Buzz from kills capped by the floor; craving clock and withdrawal |
| D17 | Kill reward: health + speed/fire-rate boost | done | |
| D18 | Teammate jump boost, 50% fall damage reduction | removed by owner | 2026-12-17: jump replaced by parry; jumping, fall damage and the jump boost are out of the design |
| D19 | Feed the machines for better loot | not started | Milestone 4 |
| D20 | Cashier: chips for health, ammo, repairs | done | |
| D21 | Chips as a weapon, coloured by value | done | |
| D22 | Paying by holding payment, change, all-or-nothing bets | not started | Milestone 4 |
| D23 | Start with 500 chips and a grey pistol | done | |
| D24 | Nine rarity tiers | done | All nine in data with colours and glow (White renamed Heavenly and moved above Gold); Chippy skin made of chips |
| D25 | Gear slot machine with reels and lines | done | |
| D26 | Features | done | |
| D27 | Big Pharma | done | Debuffs and spells, then a giant with laser eyes. Boss room on floors 3 and 8. Bane-of-Addict loot bonus is wired up and waits for Jimmy (Milestone 2) |
| D28 | Speed Dealer | done | Super fast, drains chips the longer the fight lasts. Boss room on floors 2 and 7. Kenny (Gambler) gets extra loot from him |
| D29 | Pit Boss | done | Counter move, no chips, unparryable charge. Boss room on floors 4 and 9. Bane-of-Counter loot bonus waits for Slick (Milestone 2) |
| D30 | Art, swappable for bought packs | in progress | All art/sound generated behind one manifest. Full art pass on characters, guns, floors, lighting, effects, HUD and menus built. The first look (neon night) was rejected; the bright second look is waiting for the owner's review. Still to come: music and sound pass, any bought packs |

## Milestone 1 — First playable

| # | Item | Status |
|---|---|---|
| 1 | Title screen, then a run as Kenny | done |
| 2 | 500 chips + grey pistol; move, aim, shoot, reload, jump | done |
| 3 | Casino floor: old person, drunk, bachelor party + groom, security, with levels | done |
| 4 | Kill reward; enemies drop chips | done |
| 5 | Chips thrown as a weapon | done |
| 6 | Up to two bathroom safe rooms with wrap and security | done |
| 7 | Gear slot machine with feature; all nine rarities | done |
| 8 | Jackpot meter | done |
| 9 | Rest floor with cashier | done |
| 10 | Boss floor with Pit Boss | done |
| 11 | Win and death screens with "run again" | done |

Finish line: local run works, automated checks pass, pushed, GitHub Actions green, live on Pages, docs current — see the latest commit.

## Owner changes after Milestone 1 (section 7 of the brief)

| # | Change | Status |
|---|---|---|
| 1 | White renamed Heavenly, above Gold, soft glow | done |
| 2 | Finite enemies and loot per floor, no respawns | done |
| 3 | Way bigger floors (with a minimap that fills in as you explore) | done |
| 4 | Ten floors, safe floor on 5, Ballers Club on top with gear rolling and blackjack | done |
| 5 | Boss rooms on regular floors; clear to advance | done |
| 6 | Prompts stay as they are | done (no change) |
| 7 | Q1 answer recorded | done |

## Owner changes, second round (2026-12-17)

| # | Change | Status |
|---|---|---|
| 1 | Much harder overall | done (first guess; needs the owner's read) |
| 2 | Pause | done |
| 3 | Guns that play differently (eight kinds) | done |
| 4 | Two weapon slots, and a way to see stats and traits | done |
| 5 | Slot machine locks at 1.5x per lock; spinning no longer cheap | done |
| 6 | Dash on Shift | done |
| 7 | More interesting enemies with bullet-hell moments | done |
| 8 | Bigger, harder boss rooms; Speed Dealer and Big Pharma added | done |
| 9 | Parry, replacing jump | done |

## Releases and small fixes (2026-12-17)

| Change | Status |
|---|---|
| Main game link, beta link and frozen old versions | done |
| Mirrors in Big Pharma's room | tried in v4, removed in v5 |
| High Roller no longer leaves worthless chips on the floor | done (v5) |
| Jimmy loses buzz when hit | done (v6) |
| Sharp text (game drawn at double resolution); readable trait names | done (v6) |
| No screen shake when shooting | done (v6) |
| Feedback button for testers (title, pause and end screens) | done, on beta; sends to the owner's Google Form (`src/data/feedback.ts`); not yet released to the main game |

## New ideas (section 9 of the brief) — order and open questions are in `docs/ROADMAP.md`

| # | Idea | Update | Status |
|---|---|---|---|
| N1 | Endless mode after floor 10 | A | done (released in v6) |
| N2 | Character select | A | done (released in v6) |
| N3 | Slick: Focus | A | done (released in v6) |
| N4 | Jimmy: endless stacks and withdrawal | A | done (released in v6) |
| N5 | Open casino floor with doors into side rooms (game-themed, boss, later puzzle) and loot around the map | B | not started (boss rooms already work this way) |
| N6 | Weapons made of 3-5 parts and up to 2 attachments; per-part locks; bonus for an unlocked spin | C | not started |
| N7 | Rare parts that change how a gun behaves; ammo types | C | not started |
| N8 | Plinko for gun parts with a risk slider | D | not started |
| N9 | Find parts and swap them at the cashier for a fee | D | not started |
| N10 | Maps more like a maze, "but not in a lame way" | — | done; not yet released to the main game |

## The brief's original milestones 2–9
Milestone 2 is now Update A (its two bosses are already done). The rest are not started; see section 4 of `GAME_BRIEF.md` and the "Later" list in `docs/ROADMAP.md`.
