# Checklist

Status of every design item in `GAME_BRIEF.md`. Statuses: **not started / in progress / done**.
"In progress" means part of it is in the game and the rest is scheduled for a later milestone.

## Design items

| Item | What | Status | Notes |
|---|---|---|---|
| D1 | Dungeon climb, floor by floor | done | Ten floors and the roof, then endless |
| D2 | Sin-industry floor themes | in progress | Nine casino themes on Crazy-OneShot. Bars, strip clubs, meth labs: later |
| D3 | Bathroom safe rooms, up to two, Pac-Man wrap | done | |
| D4 | Security always outside a bathroom | done | |
| D5 | Between-floors area / multiplayer hub | in progress | Three mini games (DUMPSTER DIVE, THE GETAWAY, RAT RACE) are on the rest floor, the roof and one per fight floor. The Ballers Club (floor 10) is a single-player end-game hub with gear slots, cashier and blackjack. Online hub and the #1-player wager: Milestone 7. Q1 is answered (see brief) |
| D6 | Fight, then spin for prizes and chips | done | Chips, charms, guns and parts (Crazy-OneShot) |
| D7 | Slot machines and plinko replace barrels | done | Seven machines including plinko (Crazy-OneShot) |
| D8 | Save up for jackpots | done | Jackpot meter |
| D9 | Games in safe rooms | in progress | Machines, blackjack, 21 Club, roulette, the ride (Crazy-OneShot) |
| D10 | Game-themed fights on floors | done | 21 Club, Live Roulette, VIP Room (Crazy-OneShot) |
| D11 | Themed-clear buffs (21 shots on blackjack…) | in progress | 21 shots pays double in the 21 Club; other themed buffs not built |
| D12 | Casino people, levels, random spawns, distinct behaviour | done | Changed by owner: enemies are placed randomly but are finite, nothing respawns |
| D13 | Enemy roster | in progress | About 25 kinds (Crazy-OneShot). Fremont performers and the bride not built |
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
| D27 | Big Pharma | done | The Wellness Clinic boss. Extra loot for Jimmy |
| D28 | Speed Dealer | done | The High-Limit Room boss. Extra loot for Kenny |
| D29 | Pit Boss | done | The Counting Room boss, floor 9. Extra loot for Slick |
| D30 | Art, swappable for bought packs | in progress | All art/sound generated behind one manifest. Full art pass: Milestone 9 |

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
| N5 | Open casino floor with doors into side rooms (game-themed, boss, later puzzle) and loot around the map | B | done on Crazy-OneShot (no puzzle rooms) |
| N6 | Weapons made of 3-5 parts and up to 2 attachments; per-part locks; bonus for an unlocked spin | C | done on Crazy-OneShot |
| N7 | Rare parts that change how a gun behaves; ammo types | C | done on Crazy-OneShot |
| N8 | Plinko for gun parts with a risk slider | D | done on Crazy-OneShot (CHIP DROP) |
| N9 | Find parts and swap them at the cashier for a fee | D | partly: the cashier swaps parts between your two guns; loose parts do not drop |

## Crazy-OneShot (section 10 of the brief), on its own branch, not released

| # | Asked for | Status |
|---|---|---|
| 1 | Endless mode like Balatro | done: multiplying enemies, a House Rule per floor |
| 2 | Slots are the focus | done: seven machines |
| 3 | Revenge story, alley, trash, pistol, Big Casino | done |
| 4 | Bosses and enemies that need more than shooting | done: ten bosses, each with a trick |
| 5 | Guns made of interesting parts | done: 11 guns, 40 parts, 46 charms |
| 6 | Full-screen themed machines, wild payouts, super boss | done |
| 7 | Slots needed to progress, without keys | done; whether it feels that way needs the owner's read |
| 8 | Funny themed rooms and the rollercoaster | done |
| 9 | Run lengths | tuned with bots: about 26-38 min for strong play; clumsy runs often end sooner than the 20-30 min asked for, above all with Jimmy. The 90-minute slow crawl was not measured. Needs people |
| 10 | Luck decides how, not how well | done by design; needs the owner's read |

## The owner's notes after playing Crazy-OneShot (section 11 of the brief)

| # | Asked for | Status |
|---|---|---|
| 1 | Early floors harder | done: bigger packs that call their neighbours, guests hit harder and faster. A bot loses about 5 times the health it did on floor 1 |
| 2 | No more shared spiral bullet pattern | done: every spiral and ring is gone, each boss has its own attacks |
| 3 | Machines you want to spin and spin | done: no price climb, bonus bars, three pots, double or nothing, hold to spin, cheaper bets. Whether it feels right needs the owner's read |
| 4 | Better art | done: 4x finer characters, lighting, painted rooms. Still all made by code |
| 5 | 1.5 to 2 times the space | done: floors, boss rooms, side rooms and rest floors |
| 6 | Harder challenge rooms and bosses | done: rebuilt with real rules; bosses have more health, hit more often and cannot be melted |
| - | Side effect | runs got longer: 36-50 min for strong play in bot runs, against the 20-30 asked for a perfect run |

## After going back to the street version (2027-01-01)

| # | Asked for | Status |
|---|---|---|
| 1 | "A new boss move/gimmick in some spots" | done: one new move each for the Groom, Deep Tissue, the Speed Dealer, the Pit Boss and Big Casino. Whether they are fun needs the owner's read |

## Expand the maps and challenge rooms (owner, 2027-01-01)

| # | Asked for | Status |
|---|---|---|
| 1 | Bigger, more spacious maps | built: about 1.75 times the space; waits for the owner's read |
| 2 | Challenge rooms that are actually difficult and spacious | built: twice the space, new twists, no more melting; waits for the owner's read |

## The brief's original milestones 2–9
Milestone 2 is now Update A (its two bosses are already done). The rest are not started; see section 4 of `GAME_BRIEF.md` and the "Later" list in `docs/ROADMAP.md`.
