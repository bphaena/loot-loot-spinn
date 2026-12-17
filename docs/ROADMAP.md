# Roadmap and idea list

What gets built next, in what order, and every idea that is waiting its turn. This is the planning doc: `GAME_BRIEF.md` holds the owner's design in their own words (section 9 is the newest), `docs/CHECKLIST.md` holds the status of each item, and this file holds the order and the open questions.

Rules: nothing is built until the owner gives the go-ahead. Everything lands on the beta link first and reaches the main game only when the owner says "release it". Open questions are asked one at a time when their update starts; the "proposed" answers below are only suggestions until the owner confirms them.

Last updated: 2026-12-17. Main game is v5.

---

## Proposed order

| Update | What | Why here |
|---|---|---|
| **A (next)** | Endless mode, character select, Slick, Jimmy | Small-to-medium. Uses what exists. Gives three ways to play and a reason to keep going after floor 10 |
| **B** | Map rework: open casino floor with doors into side rooms | Boss rooms already work this way, so this generalises it. Needed before game-themed rooms and puzzle rooms |
| **C** | Weapons made of parts and attachments; ammo types | The biggest change: it replaces how every gun and the gear slot machine work. Best done on its own |
| **D** | Plinko for parts; finding parts and swapping them at the cashier | Depends on C |
| Later | Game-themed rooms and their buffs, the economy ideas, more enemies, co-op, the online hub, more sin industries, the art and sound pass | From the brief's original milestones 3 to 9, unchanged |

---

## Update A — Endless mode, Slick and Jimmy (next)

### A1. Endless mode
Owner: "at floor 10 you can keep going and it just repeats with everything at a higher level. So there's like an endless mode after you win."

Proposed:
- The Ballers Club (floor 10) keeps its cash-out, and gains a second elevator: **KEEP CLIMBING**.
- Floors 11 to 20 repeat the same ten-floor pattern (four fights, rest floor, four fights, Ballers Club) with every enemy and boss level raised by 8. Then 21 to 30 at +16, and so on, forever.
- The screen shows the lap ("Lap 2, Floor 13"), and the end screen records the highest floor reached.
- You keep your guns, chips and health between laps.

Open questions:
- Should loot also get luckier each lap, so gear can keep up? (Proposed: yes, a little.)
- Is reaching floor 10 still "winning", with endless as a bonus after it? (Proposed: yes.)

### A2. Character select
A screen after the title to pick Kenny, Slick or Jimmy, showing each one's power in one line.

### A3. Slick — Class: Counter — "Focus"
Owner: catches projectiles and has options for what to do with them. "For 4 seconds he has a parry like ring that absorbs all bullets into his 'count'. Then you can hold down a button to either charge up the AOE burst or do some healing (half charge uses half the count up and does half the damage/healing the full count would have done)."

Proposed:
- **Focus** (Space, in place of the normal parry): a ring around Slick for 4 seconds. Every enemy shot that touches it is absorbed and adds to his **count**, shown on screen.
- **Hold one button to charge a burst**: releases stored shots as an explosion around him. Damage scales with the count spent.
- **Hold another button to charge a heal**: turns stored shots into health.
- Charge sets how much of the count is spent: half charge spends half and gives half the effect.
- He is the Pit Boss's natural enemy, so he gets the extra-loot bonus from him (already wired up).

Open questions:
- Does Focus replace the brief's original Slick idea (D15: "enemies killed per floor give buffs, buffed for the first 10% of the round"), or is it added on top? (Proposed: replace.)
- Does Slick still have the ordinary parry, or is Focus his parry? Melee hits and shockwaves are not projectiles: can Focus block them? (Proposed: Focus is his parry; it absorbs shots only, and he dashes away from melee.)
- Cooldown on Focus, the largest count he can hold, and whether the count is kept between floors.
- Which buttons charge the burst and the heal. (Proposed: F for burst, G for heal.)
- Unparryable attacks (lasers, the Pit Boss charge, floor circles): still not absorbable? (Proposed: yes, still dash those.)

### A4. Jimmy — Class: Addict
Owner: "stack buffs from kills infinitely but if he goes too long without a kill (menus and boss fights stop or slow the countdown) he gets a massive withdrawal debuff. Very snowbally, big risks and big rewards. Gotta move fast and can't spend too long on a cleared floor or safe room."

Proposed:
- Every kill adds one stack that never expires: a small permanent bonus to damage, fire rate and speed, with no cap.
- A **craving timer** is always counting down and a kill refills it. It stops while a menu is open and runs slowly during a boss fight.
- If it runs out: **withdrawal**. He is much slower and weaker and hurts more easily until his next kill.
- He is Big Pharma's natural enemy, so he gets the extra-loot bonus from him (already wired up).

Open questions:
- How long is the timer, and does it get shorter as stacks grow? (Proposed: 20 seconds, flat.)
- Does withdrawal also cost him stacks, or only weaken him until the next kill? (Proposed: he loses a share of his stacks too. That is the "big risk".)
- What about the rest floor and the Ballers Club, where there is nothing to kill? (Proposed: the timer is paused on those two floors only. A cleared fight floor and the bathrooms are not safe for him.)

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
