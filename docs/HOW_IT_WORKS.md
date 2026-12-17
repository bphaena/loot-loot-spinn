# LOOT LOOT SPINN — how the current game works

A full description of the game as it stands at the end of Milestone 1: what the player does, every rule and number behind it, how the art and sound are made, and how the code is organised.

Every number below is a tuning value that lives in `src/data/`. Any of them can be changed on request.

---

## 1. The run at a glance

You play **Kenny, the Gambler**. A run is three floors, climbed by elevator:

| Floor | What it is | How you leave |
|---|---|---|
| 1 — The Casino Floor | A large fight floor (52 x 34 tiles) with enemies, card tables, slot machines and one or two bathrooms | Beat the Groom; the elevator at the top unlocks |
| 2 — Rest Floor | A small safe room with a cashier and a gear slot machine. No enemies | The elevator is already open |
| 3 — The High Limit Room | The Pit Boss arena | Beat the Pit Boss to win the run |

You start with **500 chips** and a **Grey Pistol**. Dying shows the "YOU BUSTED" screen; winning shows "YOU BEAT THE HOUSE!". Both have a Run Again button. Every run has a new random map layout. Nothing is saved between runs.

---

## 2. The player

| Stat | Value |
|---|---|
| Health | 100 |
| Move speed | 190 pixels per second (a tile is 48 pixels) |
| Jump | About 38 pixels high, about 0.65 seconds in the air |
| Invulnerable after being hit | 0.5 seconds (you blink) |
| Normal critical-hit chance | 5%, for 2.5x damage |

### Height and jumping
The game is top-down but has a real height axis. You have a shadow on the ground and your character rises above it.

- **Jumping dodges ground-level attacks.** Enemy shots fly low, so being more than 18 pixels up means they pass under you. Melee swings miss above 20 pixels. The Pit Boss shockwave misses above 10 pixels.
- **Card tables are low obstacles** (16 pixels tall). They block walking, but you can jump onto them, stand on them and walk off the edge.
- **Walls and slot machines** are full height and always block you and all shots.
- **Fall damage** exists: a fall of more than 90 pixels costs 0.5 health per extra pixel, halved if the fall came from a teammate boost. A normal jump cannot reach 90 pixels, so this never triggers yet. It is there for the co-op jump boost in Milestone 6.

### Kill reward (everyone gets this)
Each kill:
- heals **4 health**, and
- adds one **boost stack** for 4 seconds (up to 3 stacks; a new kill refreshes the timer). At 3 stacks you have **+20% move speed and +25% fire rate**; fewer stacks give a proportional share. When the timer runs out all stacks are lost.

### Kenny's class power
For **3 seconds after any kill, every hit Kenny lands is a "jackpot hit"**: a guaranteed critical for 2.5x damage, shown as a gold "777" number with its own sound, and a gold aura around Kenny. This applies to bullets and thrown chips. Chaining kills keeps the window open.

---

## 3. Guns

You carry one gun. Four types exist:

| Gun | Damage per bullet | Shots per second | Magazine | Reload | Notes | Spare ammo when new |
|---|---|---|---|---|---|---|
| Pistol | 12 | 4 | 12 | 1.1s | Accurate | 168 |
| Revolver | 30 | 1.8 | 6 | 1.5s | Very accurate, fast bullets | 60 |
| SMG | 6 | 11 | 30 | 1.6s | Sprays | 240 |
| Shotgun | 7 x 6 pellets | 1.4 | 5 | 1.8s | Wide spread | 40 |

- **Ammo:** each gun has a magazine and spare ammo. R reloads. If you fire on an empty magazine it reloads by itself. With no spare ammo the gun just clicks.
- **Durability:** starts at 100 and drops 0.12 per shot (about 830 shots). At 0 the gun is **broken** and does half damage until repaired at the cashier.
- **Swapping:** press E on a gun lying on the floor. Your old gun drops at your feet. Your spare ammo converts in proportion (half-full reserves stay half-full).

---

## 4. Loot tiers (rarity)

Every gun has one of nine rarities, lowest to highest:

| # | Tier | Colour | Damage multiplier | Trait slots | Chance per loot roll | Spin cost | "Worth" |
|---|---|---|---|---|---|---|---|
| 1 | Grey | grey | 1.00x | 1 | 60% | 40 | 50 |
| 2 | Blue | blue | 1.15x | 1 | 25% | 50 | 120 |
| 3 | Orange | orange | 1.30x | 2 | 9% | 60 | 300 |
| 4 | Red | red | 1.50x | 2 | 4% | 80 | 700 |
| 5 | Gold | gold | 1.75x | 3 | 1.5% | 100 | 1,500 |
| 6 | Heavenly | white, soft glow | 2.05x | 3 | 0.4% | 120 | 4,000 |
| 7 | Prismatic | turquoise, glows | 2.50x | 4 | 0.08% | 160 | 10,000 |
| 8 | Dark Matter | black, glows purple | 3.10x | 5 | 0.015% | 200 | 25,000 |
| 9 | Chippy | green and white, glows | 3.10x | 5 | 0.003% | 200 | 250,000 |

- **Chippy** has exactly the power of Dark Matter, is worth 10x the chips, and its skin is drawn in green and white chip stripes.
- **How rarity changes a gun:** damage gets the full multiplier. Fire rate gets a quarter of the bonus and magazine size gets 40% of it (so a Heavenly gun fires about 26% faster and holds about 42% more). Reload time is not changed by rarity.
- **"Worth"** is shown on the slot machine screen. Nothing can be sold yet, so it is only a displayed number for now.
- **Lucky rolls:** some sources roll with luck, which shifts the odds toward higher tiers. The Groom's drop is 2x lucky and a jackpot drop is 3x lucky. (Each tier's weight is multiplied by the luck number once per tier above Grey.)

### Where guns come from
- The **Groom** always drops one.
- Each **jackpot payout** drops one.
- Any other enemy has a **2%** chance to drop one.
- Found guns arrive with random stat lines, and each trait slot has a 60% chance to already hold a trait.

### Traits
Each trait slot holds one trait or is empty. Duplicates stack.

| Trait | Reel symbol | Effect |
|---|---|---|
| High Roller | $$$ | +20% damage |
| Hot Streak | HOT | +20% fire rate |
| Deep Pockets | MAG | +40% magazine |
| Quick Hands | QCK | -25% reload time |
| Lucky 7 | 777 | +15% critical-hit chance (bullets) |
| Piercing | >>> | Bullets pass through 1 more enemy |
| Ricochet | <^> | Bullets bounce off walls once |
| Bloodsucker | VMP | Heal 0.6 health per bullet hit |
| Chip Magnet | CHP | +25% chips from kills |
| Sturdy | STR | Gun wears out half as fast |

---

## 5. The gear slot machine

Walk up to a red and gold machine marked "GEAR SLOTS" and press E. Your equipped gun appears on its screen with:

- **Trait reels** — one reel per trait slot.
- **Stat lines** — four bars: damage, fire rate, magazine, reload. Each line is a multiplier on that stat between 0.85x and 1.30x. A fresh starting pistol has every line at exactly 1.00x.

Press F (or click the button) to pay and spin. The price depends on the gun's rarity (see the table above). The reels spin for 1.8 seconds, stop one at a time, and then the result is applied.

**What a normal spin does**
- Every trait reel lands on a random trait, or lands **empty** 15% of the time.
- Every stat line is re-rolled between 0.85x and 1.30x. Low rolls are more likely than high ones; the average is about 1.03x.
- So a spin **can make the gun worse**. It is a gamble.

**Features (7% of spins)** — the big win:
- adds one trait slot, already filled (up to 6 slots),
- adds a permanent +12% to damage and magazine, and +6% to fire rate and reload speed,
- raises the rarity one tier,
- fully repairs the gun,
- and never lowers a stat line or empties a reel on that spin.

A Dark Matter gun cannot go higher by a normal feature; instead each feature on it has a 10% chance to turn it **Chippy**.

**Where the machines are:** one inside every bathroom (the safe place to spin), one out on the open casino floor (risky), and one on the rest floor. The game does not pause while the menu is open, and walking away closes it. The purple and blue machines are decoration only.

---

## 6. Chips

Chips are both your money and a weapon. They are in-game currency only.

**Getting chips:** enemies drop them, the jackpot pays them, and you pick them up by walking near them (they are pulled toward you from 110 pixels away). Dropped chips, ammo and hearts vanish after 40 seconds.

**Spending chips:** the gear slot machine and the cashier.

**Throwing chips (right click):**

| Chip | Colour | Damage |
|---|---|---|
| 1 | White | 4 |
| 5 | Red | 9 |
| 25 | Green | 18 |
| 100 | Black | 36 |
| 500 | Purple | 80 |
| 1,000 | Gold | 130 |

- Q or the mouse wheel picks the chip. If you cannot afford the selected one, the largest you can afford is thrown.
- Throwing a chip takes it out of your total. **A chip that hits is spent. A chip that misses lands on the floor and can be picked back up.** Chips fly about 500 pixels.
- You can throw about three chips a second.
- **Wind-up:** hold right click. A ring fills around Kenny over 0.6 seconds. A fully wound-up throw does 2.5x damage, flies 40% faster and passes through 2 extra enemies. You move 25% slower while winding up. This is the wind-up attack the Pit Boss counters.

---

## 7. The jackpot meter

The bar at the top of the screen. Each kill fills it: Old Timer 8, Bachelor 9, Drunk 10, Security 20, Groom 40, plus 20% per enemy level above 1. The Pit Boss does not fill it.

When it fills (first target: 100) it pays out next to you:
- a burst of **150 chips** (plus 75 for each floor above the first), and
- **one gun**, rolled 3x lucky.

Any overflow carries over, and the next target is 30% bigger (100, 130, 169, ...). The meter is shared by the whole team and carries between floors.

---

## 8. Other drops and the cashier

**Drops from ordinary enemies:** 14% chance of an ammo box (1.5 magazines of rounds), 8% chance of a heart (+15 health), 2% chance of a gun.

**The cashier (rest floor):**

| Key | Item | Price |
|---|---|---|
| 1 | +25 health | 30 chips |
| 2 | 3 magazines of ammo | 30 chips |
| 3 | Full gun repair | 1 chip per missing durability point |

---

## 9. Bathrooms and the Pac-Man wrap

Each casino floor has **one or two bathrooms** (two 75% of the time), built against the west and east walls, at the same height on the map.

- **Safe room:** inside the tiled area enemies cannot enter, nothing can damage you, and no shots can cross the doorway in either direction (yours included).
- **The wrap:** the glowing teal door in the outer wall at the back of a bathroom sends you to the matching teal door on the opposite side of the map. With two bathrooms you arrive in the other bathroom. With one, you arrive out of a bare door in the far wall. It works both ways.
- **Security:** exactly one guard stands outside each bathroom door.
- Each bathroom has a gear slot machine and a (decorative) sink.

---

## 10. Enemies

Every enemy has a level shown over its head. Each level above 1 adds +30% health, +15% damage and +25% chips. Every attack is warned by a red "!" and a shake before it lands.

| Enemy | Health | Speed | Behaviour | Chips (avg) |
|---|---|---|---|---|
| **Old Timer** | 32 | 46 (very slow) | Shuffles to about 270 pixels away, then lobs a coin every 2 seconds (8 damage). Backs away if you get close | 12 |
| **Drunk** | 44 | 88 | Staggers toward you in a weave. Within 165 pixels he winds up, then lunges fast in a straight line (13 damage), then is dazed and helpless for 1 second | 15 |
| **Bachelor** | 36 | 122 (fast) | Comes as a pack of 4 with the Groom. They circle in and punch (7 damage). 40% faster for 4 seconds when the Groom shouts; 25% faster for good once the Groom is dead | 14 |
| **The Groom** (mini boss) | 520 | 68 | Keeps a medium distance. Sprays 7 champagne shots in a cone every 3.4 seconds (9 damage each). Shouts "LET'S GOOO!" every 8 seconds to rally the bachelors. Always drops a gun. Beating him unlocks the elevator | 140 |
| **Security** | 150 | 138 (fast) | Stands at his post and ignores you until you come within 175 pixels or shoot him. Then chases and swings a baton (18 damage). If led more than 430 pixels from his post he walks back, healing 20 health a second | 40 |
| **THE PIT BOSS** (boss) | 1,100 | 78 | See section 11 | 0 |

**Random spawns:** on the casino floor Old Timers and Drunks keep appearing, at least 520 pixels away from you. The first arrives after 2 seconds, then about every 3.2 seconds, speeding up the longer you stay (down to every 1.4 seconds). At most 14 are alive at once. Their level goes up by one for every 50 seconds you spend on the floor, and one in four spawns a level higher.

Enemies walk straight toward their target and slide along walls; they do not plan routes around furniture.

---

## 11. The Pit Boss

1,100 health, in an arena with four pillars and two card tables.

**Attacks** (one every 2.4 seconds):
- **Stomp** — after a 0.75 second wind-up, a ring spreads across the floor out to 440 pixels (15 damage). Jump over it.
- **Dice** — a fan of 7 dice (9 damage each). Jump over them or sidestep.
- **Charge** — he tracks you for 0.65 seconds, then rushes in a straight line (18 damage).

Up close he favours the stomp; at range he favours dice and the charge.

**The counter** — his signature move. When he sees a player within 560 pixels winding up a chip throw (or on his own roughly every 9 seconds) he takes a glowing gold **COUNTER STANCE** for 1.2 seconds. Anything that hits him during the stance does **no damage** and is thrown straight back at whoever fired it: 14 damage for a bullet or quick chip, 32 for a wound-up chip. He cannot counter again for 4.5 seconds.

**Enraged** — below half health: attacks every 1.5 seconds, wind-ups 20% shorter, 25% faster on his feet, and 9 dice instead of 7.

**He drops no chips** and does not fill the jackpot meter.

**Safety net:** if you run completely out of spare ammo on the boss floor, an ammo box appears somewhere in the arena every 8 seconds.

---

## 12. Screen and controls

**Controls:** WASD or arrow keys move. Mouse aims. Left click shoots. R reloads. Space jumps. Right click (or Shift) throws a chip; hold to wind up. Q or the mouse wheel picks the chip. E uses things and closes menus. F spins. 1/2/3 buy at the cashier. Esc closes a menu. M mutes.

**On screen:**
- Top left: health bar, chip count, kill-boost stacks and timer, "SAFE ROOM" notice.
- Top centre: jackpot meter; Kenny's jackpot-hit countdown; boss or Groom health bar.
- Top right: floor name and current objective.
- Bottom left: gun picture (tinted by rarity), name, ammo, durability.
- Bottom right: the six chips with the selected one framed.
- Gold arrows at the screen edge point to the Groom, then green arrows point to the open elevator.
- "[E] ..." prompts appear next to anything you can use.

---

## 13. Art and sound

There are no image or audio files in the game. Everything is made by code when the game starts.

**Pictures** (`src/assets/draw.ts`): each picture is painted pixel by pixel onto a tiny canvas, then shown at 3x size with hard edges for the pixel-art look. Characters are 20 x 26 pixels.

- **People** all come from one "person painter" that takes a description: skin, hair colour and style, shirt, trousers, shoes, and extras such as a walker, bottle, bow tie, sunglasses, party hat or top hat. Each character has three frames (standing and two walking steps) and gets a dark outline so it reads clearly. Adding a new enemy look is one line of description.
- **Also drawn:** floor and wall tiles for each theme, bathroom tiles, the wrap door, card tables, both slot machines, the cashier booth, the elevator (open and closed), six chips, four guns plus a chip-striped Chippy version of each, bullets, coins, dice, champagne, ammo box, heart, shadows and glows.
- **Rarity colour** is applied by tinting the grey gun picture, so one drawing covers eight tiers. Glowing tiers add a pulsing light behind the gun.

**Sounds** (`src/assets/manifest.ts`): about 30 effects, each a short recipe of beeps, slides and noise bursts played through the browser's audio system. There is no music yet.

**The asset manifest:** every picture and sound has a name (for example `char_kenny_0` or `prop_slot`) listed in one file, `src/assets/manifest.ts`. The rest of the game only ever asks for assets by name. To use a bought sprite pack, an entry is switched from "generated" to "file" with the path to the image, and no game code changes.

---

## 14. How the code is organised

**There is no backend.** The game is a set of static files that run entirely in the player's browser. There is no server, no accounts, no database and no saved progress. GitHub only hosts the files.

It is built in four layers, deliberately kept apart so that co-op can be added later:

| Folder | What it holds |
|---|---|
| `src/data/` | Every tuning number and content list: rarities, guns, traits, enemies, floors and themes, classes, prices. No rules |
| `src/sim/` | The **simulation**: all game rules. It knows nothing about the screen, keyboard, mouse or sound |
| `src/assets/` | The asset manifest, the pixel painters and the sound player |
| `src/game/` | The screens (title, game, end), the HUD and the menus. It draws what the simulation says and holds no rules |

**How one frame works**
1. The game screen reads the keyboard and mouse and turns them into a small **input command** ("move right, aiming here, firing, jump pressed").
2. The simulation advances in fixed steps of 1/60 of a second, however fast the screen is drawing. Each step takes the input command for each player and updates everything: players, enemies, shots, pickups, shockwaves, slot machines, spawns.
3. The simulation writes a list of **events** ("shot fired", "enemy killed", "jackpot", "feature hit"). The screen reads that list to play sounds, shake the camera and show floating numbers.
4. The screen redraws every character and object at its current position.

**Why it is built this way**
- The world holds a **list of players**, never a single player. Enemies target the nearest living player; the jackpot is shared.
- Because the simulation only needs input commands in and gives events out, the same rules can later run on a server with several players' commands arriving over the internet.
- All randomness comes from one **seeded** generator, so the same seed and the same inputs always give the same run. That is what makes the automated tests repeatable.
- Menus are simulation actions too ("spin", "buy health"), so the result of a spin is decided by the rules, not by the screen.

**Floors and themes:** the run is a list of floor descriptions in `src/data/floors.ts` (type, theme, size, objective, boss). A theme names which tiles to paint with and which enemies spawn. New sin industries are added as new themes and new entries in that list.

**Tools:** TypeScript, Phaser 4.3 (the game engine that draws and handles input), Vite (runs the local version and builds the published one).

**Checks that run before anything is called working**
- `npm test` — 25 automated rule checks: starting kit, movement, jumping and fall damage, kill reward, Kenny's power, jackpot, chips, bathrooms and security, the slot machine and features, loot odds, cashier, elevator, the Pit Boss counter, and an auto-player that completes whole runs.
- `npm run build` — checks the code for type errors and builds the published version.
- `npm run check:browser` — plays every floor in an invisible browser, fails on any error, and saves screenshots.

**Publishing:** every push to the `main` branch on GitHub triggers a workflow that runs the tests, builds the game and publishes it to https://bphaena.github.io/loot-loot-spinn/.

---

## 15. Designed but not in the game yet

Slick and Jimmy, Big Pharma and the Speed Dealer, plinko, game-themed floors and their clear buffs, paying by holding items, feeding machines for better loot, bachelorette parties and Fremont performers, co-op and the teammate jump boost, the between-floors hub, other sin industries, and the full art and sound pass. See `docs/CHECKLIST.md` for the status of each design item and `docs/DECISIONS.md` for every judgment call made so far.
