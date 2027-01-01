# Roadmap and idea list

What gets built next, in what order, and every idea that is waiting its turn. This is the planning doc: `GAME_BRIEF.md` holds the owner's design in their own words (section 9 is the newest), `docs/CHECKLIST.md` holds the status of each item, and this file holds the order and the open questions.

Rules: nothing is built until the owner gives the go-ahead. Everything lands on the beta link first and reaches the main game only when the owner says "release it". Open questions are asked one at a time when their update starts; the "proposed" answers below are only suggestions until the owner confirms them.

Last updated: 2026-12-30. **Main game is v6.** The `Crazy-OneShot` branch (section 10 of the brief) holds a much bigger version that already includes Updates B, C and D below in its own form. The owner played it and sent six notes (section 11 of the brief); all six are built. **Next: the owner plays the new version.** Open question: runs now take 36-50 minutes in bot tests against the 20-30 asked for; keep, or cut a floor or two? Then tune, and the owner decides whether it replaces the beta.

Questions to ask after they play, one at a time: is it too hard or too easy, and on which floor; which machine is the most and least fun; did any boss trick go unnoticed; do runs feel too long?

---

## Proposed order

| Update | What | Why here |
|---|---|---|
| **A (released as v6)** | Endless mode, character select, Slick, Jimmy | Done; details in `docs/HOW_IT_WORKS.md` sections 1 and 2, and the judgment calls in `docs/DECISIONS.md` |
| **B (next)** | Map rework: open casino floor with doors into side rooms | Boss rooms already work this way, so this generalises it. Needed before game-themed rooms and puzzle rooms |
| **C** | Weapons made of parts and attachments; ammo types | The biggest change: it replaces how every gun and the gear slot machine work. Best done on its own |
| **D** | Plinko for parts; finding parts and swapping them at the cashier | Depends on C |
| Later | Game-themed rooms and their buffs, the economy ideas, more enemies, co-op, the online hub, more sin industries, the art and sound pass | From the brief's original milestones 3 to 9, unchanged |

---

## Update A — Endless mode, Slick and Jimmy (released as v6)

Built as the owner described, with their follow-up answers: Focus replaces Slick's original brief wording; Jimmy's stat is "buzz" and is capped by the number of enemies on the floor; Focus is a slightly better parry with a much worse cooldown on a miss, gets shorter with each use on a floor, and brings three security guards if overused.

The owner tried it on beta, asked for three changes (Jimmy loses buzz when hit; sharper text; no screen shake when shooting) and released it. They have not yet said how the balance feels, so these are still worth asking about (all are single numbers that can be changed):
- Is 2 buzz lost per hit right for Jimmy?
- Is 20 seconds the right craving clock for Jimmy, and is losing half his buzz the right price?
- Is Focus too strong at 4 seconds, or the 5-second miss penalty too harsh? Is security on every 8th use too early or too late?
- Burst and heal sizes: 40 count is roughly 36 gun shots of damage in one blast, or 60 health.
- Does +8 levels per lap make floor 11 a wall, or too soft?

---

## Update B — Map rework: open floor with doors into side rooms

Owner: "big open Casino floors like we have now and then doors on walls that open into other areas like the game themed rooms and boss rooms and eventually puzzle rooms. As you climb, each floor will start with the open casino floor, roaming enemies, the bathrooms, and some loot around the map."

Proposed:
- Every fight floor starts on the open casino floor with roaming enemies, the bathrooms and loot placed around the map.
- Doors along the outer walls lead into separate rooms: the boss room (always one), and one or two others.
- First kinds of side room: a game-themed room (blackjack first, since the table exists), and a loot or plinko room. Puzzle rooms come later.
- This is where the brief's D10 (game-themed fights) and D11 (themed-clear buffs such as 21 shots on a blackjack floor) get built.

Open questions:
- What "loot around the map" is: guns lying about, chests to open, machines to play? (The brief says slot machines and plinko replace chests.)
- Are side rooms optional, apart from the boss room?
- What a puzzle room is.

---

## Update C — Weapons made of parts

Owner: "each weapon is a collection of 3-5 parts and up to 2 attachments. Each part can be locked or rolled or you can roll a whole weapon (you should get a bonus for not locking anything). Similar to Borderlands style loot. Parts come with stats and the rarity of the part determines how many trait slots it provides and what kind of stats it gives. Some rare parts or attachments should be able to change the character of the weapon and maybe we also add 'ammo types' as something that can be swapped or maybe you can cycle between special and standard ammos."

Proposed:
- A gun is a body (which sets its kind: pistol, shotgun and so on) plus parts such as barrel, grip and magazine, plus up to two attachments such as a sight or a muzzle.
- Each part has its own rarity. Rarity sets the part's stats and how many trait slots it brings.
- The gear slot machine shows one reel per part. Lock any part (still 1.5x per lock), or spin the whole gun with nothing locked for a bonus.
- Rare parts and attachments can change how a gun behaves: for example a barrel that makes shots bounce, or a magazine that makes them explode.
- Ammo types: a standard and a special ammo per gun, with a key to cycle between them.

Open questions:
- This replaces today's system (one rarity per gun, trait reels, four stat lines). What happens to the gun's overall rarity and colour: worked out from its parts?
- What the bonus for an unlocked whole-gun spin is. (Proposed: a better feature chance.)
- Which ammo types exist, and whether special ammo is found, bought or unlimited.

---

## Update D — Plinko, and swapping parts

Owner: "drop parts of the gun like plinko balls and where it lands determines if you get an upgrade or downgrade and a risk slider determines by how much." And: "the ability to find parts and swap them out at the cashier or something for a fee."

Proposed:
- A plinko board: pick a part from your gun, set the risk slider, drop it. The slot it lands in upgrades or downgrades that part. Higher risk means bigger swings both ways.
- Loose parts drop as loot. The cashier fits a loose part to your gun for a fee.

Open questions:
- Does a plinko drop cost chips as well as risking the part?
- Can a part be destroyed outright on the worst slot?

---

## Later (from the brief's original milestones, unchanged)

- Themed-clear buffs and more games in safe rooms (D9 to D11), beyond what Update B covers.
- Economy: paying by holding out chips or items, change, all-or-nothing bets, feeding machines for better loot (D19, D22).
- More enemies: bachelorette party and bride, Fremont street performers (D13).
- Online co-op.
- The online hub between floors, and the #1-player all-gear wager (D5).
- More sin industries: bars, strip clubs, meth labs (D2).
- Art and sound pass, including bought packs (D30).

## Tried and dropped

- Jumping, fall damage and the teammate jump boost (removed in v3, replaced by parry and dash).
- Mirrors in Big Pharma's room that bounce his lasers back (v4 only; removed in v5).
