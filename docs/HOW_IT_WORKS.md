# LOOT LOOT SPINN — how the current game works

A full description of the game as it stands in v6, the current main game (three characters, endless mode, dash, parry, two weapon slots, eight guns, slot-machine locks, four bosses in sealed boss rooms): what the player does, every rule and number behind it, how the art and sound are made, and how the code is put together.

Every number below is a tuning value that lives in `src/data/`. Any of them can be changed on request.

---

## 1. The run at a glance

You play **Kenny, the Gambler**. A run is ten floors, climbed by elevator:

| Floor | What it is | Size (tiles) | Enemy level | Packs | Boss room |
|---|---|---|---|---|---|
| 1 | Casino fight floor | 100 x 66 | 1 | 12 | The Groom + 4 bachelors |
| 2 | Casino fight floor | 100 x 66 | 2 | 14 | THE SPEED DEALER |
| 3 | Casino fight floor | 110 x 72 | 3 | 16 | BIG PHARMA |
| 4 | Casino fight floor | 110 x 72 | 4 | 18 | THE PIT BOSS |
| 5 | **Rest floor** (safe) | 24 x 16 | — | — | — |
| 6 | Casino fight floor | 120 x 80 | 5 | 20 | The Groom + 7 bachelors |
| 7 | Casino fight floor | 120 x 80 | 6 | 22 | THE SPEED DEALER |
| 8 | Casino fight floor | 120 x 80 | 7 | 24 | BIG PHARMA |
| 9 | Casino fight floor | 120 x 80 | 8 | 26 | THE PIT BOSS |
| 10 | **The Ballers Club** (safe hub) | 32 x 20 | — | — | — |

A tile is 48 pixels and the screen shows about 27 x 15 tiles, so the biggest floors are roughly 4.5 screens wide and 5 screens tall.

**Every fight floor is a maze**, new each time: wide hallways (about 5 tiles) that wind between rooms, with the fights mostly in the rooms. It is built so that getting lost is fun and never a chore:

- **Loops everywhere.** Two places side by side are never a very long walk apart, so there is nearly always another way round. The game draws six mazes for each floor and keeps the one with the best walk to the boss room (about a third to a half longer than a straight line) and a short way from there to the elevator.
- **Every dead end pays.** The few dead ends are short, and each holds a gear slot machine or a stash (40 chips plus 10 per level, and a health or ammo pickup). Stashes never disappear.
- **Cracked walls** are bare orange plaster with dark cracks (orange on the minimap). Three shots, one dash or any explosion brings one down for good and opens a shortcut. Enemy shots do nothing to them.
- **One hidden vault per floor**, sealed on all sides, with cracked walls as the only way in: a gun (the best of four lucky rolls) and 120 chips plus 30 per level.
- **Walls you can use.** Some walls are banks of slot machines, and some are low rows of card tables that you can see and shoot over but not walk through.
- **Arrows on the carpet** lead you to the boss room once you have found it (red), and to the elevator once the boss is beaten (green).
- The maze gets more winding and less roomy as you climb.

**On a fight floor** you arrive at the bottom. Somewhere in the far part of the floor is a big walled **boss room** with one door. You have to find it and walk in. The moment you are properly inside, **the door seals** and the fight starts; it opens again when everything in the room is beaten. That also unlocks the elevator at the top of the floor. Enemies in the boss room cannot be hurt from outside the door. Each boss is the same level as its floor.

**Enemies are finite.** Every enemy a floor will ever have is placed when the floor is built. Nothing respawns. The number left is shown under the minimap. You do not have to kill them all, only clear the boss room.

**The rest floor (5)** has a cashier, a gear slot machine and a blackjack table. **The Ballers Club (10)** is the end-game hub: a cashier, four gear slot machines and two blackjack tables. Stay as long as you like, then use the **CASH OUT** door at the top to finish the run and see the win screen.

**Endless mode.** The Ballers Club elevator asks you to choose: **cash out** (you win, the run ends) or **keep climbing**. Climbing starts floor 11, and the same ten floors repeat (fights, rest floor on 15, fights, another Ballers Club on 20, and so on forever). Each time round, every enemy and boss is **8 levels higher** and loot rolls are 50% luckier. You keep your guns, chips and health. The end screen shows the highest floor you reached.

**Three characters.** The title screen asks who you are playing: Kenny, Slick or Jimmy (section 2). "Run again" keeps the same character; the end screen also has "pick a different character".

You start with **500 chips** and a **Grey Pistol**. Dying shows the "YOU BUSTED" screen. Both end screens have a Run Again button. Every run has new random map layouts. Nothing is saved between runs.

---

## 2. The player

| Stat | Value |
|---|---|
| Health | 100 |
| Move speed | 190 pixels per second (a tile is 48 pixels) |
| Invulnerable after being hit | 0.5 seconds (you blink) |
| Normal critical-hit chance | 5%, for 2.5x damage |

There is **no jumping** any more (owner decision): Space is parry and Shift is dash.

### Dash (Shift)
- A burst of about 100 pixels in 0.15 seconds, in the direction you are moving (or aiming, if you are standing still).
- **You cannot be hurt for 0.2 seconds**, so you can dash straight through shots, shockwaves and laser beams.
- 0.8 second cooldown. A bar at the bottom of the screen shows when it is ready.

### Parry (Space)
Press it just before something hits you. The parry is "up" for **0.2 seconds** (a bright ring around you).

- **A shot caught in the ring is sent back** where you are aiming, 70% faster, for 5x its damage (or twice your gun's damage if that is more). One parry can catch several shots.
- **A melee hit that lands during the parry does nothing**, stuns the attacker (1.7 seconds; 0.9 for bosses) and hits them back for twice your gun's damage. **Stunned enemies take 50% more damage.**
- **A Pit Boss shockwave** can be parried too.
- A successful parry has no cooldown and makes you untouchable for 0.35 seconds. A parry that catches nothing costs you a 0.6 second wait.
- **Some attacks cannot be parried** and are marked in purple with "CAN'T PARRY — DASH": the Pit Boss's charge, laser beams, and anything that erupts from a warning circle on the floor. Dash out of those.

### Cover
- **Walls, pillars and slot machines** block you, every shot, and laser beams.
- **Card tables** block walking, but shots (yours and theirs) fly over them.

### Debuffs
- **SLOWED:** you move at 60% speed. From puddles, gas clouds and Big Pharma's pills.
- **WEAKENED:** your hits do 60% damage for 6 seconds. From Big Pharma's purple bolt.

### Kill reward (everyone gets this)
Each kill:
- heals **2 health**, and
- adds one **boost stack** for 4 seconds (up to 3 stacks; a new kill refreshes the timer). At 3 stacks you have **+20% move speed and +25% fire rate**; fewer stacks give a proportional share. When the timer runs out all stacks are lost.

### Kenny — Gambler
For **3 seconds after any kill, every hit Kenny lands is a "jackpot hit"**: a guaranteed critical for 2.5x damage, shown as a gold "777" number with its own sound, and a gold aura around Kenny. This applies to bullets and thrown chips. Chaining kills keeps the window open. He gets extra loot from the Speed Dealer.

### Slick — Counter: Focus
Slick has **Focus** instead of the normal parry.

- **Space** puts up a gold ring around him, a bit wider than a parry, for **4 seconds**. Every enemy shot that touches it is **absorbed** (not sent back) and adds 1 to his **count**, up to 40. A melee hit or a shockwave that lands during Focus is blocked like a parry (the attacker is stunned and hit back) and adds 3. Purple attacks still cannot be blocked.
- **Hold F to charge a burst**, then let go: an explosion around him (190 pixels). Each count spent does 90% of one shot from the gun in his hands (at least 10).
- **Hold G to charge a heal**, then let go: 1.5 health per count spent.
- A full charge takes 1 second and spends the whole count. Letting go early spends that share: **half a charge spends half the count for half the effect**.
- **The costs.** After a Focus that caught something he waits 1.2 seconds. After one that caught **nothing** he waits **5 seconds**. Each use on the same floor lasts 0.3 seconds less than the one before (4.0, 3.7, 3.4 ... down to 1.2). And every **8th use on a floor**, three **security guards** appear nearby and chase him without ever giving up. The HEAT pips at the bottom of the screen count toward it. A new floor resets all of this.
- His count carries over between floors. He gets extra loot from the Pit Boss.

### Jimmy — Addict: buzz
- **Every kill adds 1 buzz.** Each point of buzz is +1.2% damage, +0.5% fire rate and +0.3% move speed, and it does not wear off.
- **Every hit he takes costs 2 buzz** (puddle and gas ticks count too).
- **The cap is the floor.** He can never hold more buzz than the number of enemies the floor started with (shown as "BUZZ 18 / 60"). Buzz above the next floor's cap is trimmed when he arrives.
- **The craving clock** gives him **20 seconds** to get a kill; every kill refills it. It **stops while a menu is open**, runs at about a third speed during a boss fight, and is off on the rest floor and the Ballers Club. It does **not** stop in a bathroom or on a cleared floor.
- **Withdrawal.** If the clock runs out he loses **half his buzz**, moves 30% slower, deals 40% less damage and takes 50% more, until his next kill. A rest floor also ends it.
- He has the normal parry. He gets extra loot from Big Pharma.

---

## 3. Guns

You carry **two guns** and switch between them with **Q** (a quarter-second swap). Each gun keeps its own magazine and spare ammo.

There are eight kinds, and each one plays differently:

| Gun | Damage | Shots / s | Magazine | Reload | Range | How it plays |
|---|---|---|---|---|---|---|
| **Pistol** | 13 | 4.5 | 12 | 1.0s | long | Steady and accurate, quick to reload, +10% critical chance |
| **Revolver** | 34 | 1.7 | 6 | 1.6s | long | Heavy rounds go through one enemy and shove them back |
| **SMG** | 6 | 12 | 32 | 1.5s | short | Bullet hose. The longer you hold the trigger, the wilder the spread (it settles when you let go) |
| **Shotgun** | 8 x 7 pellets | 1.3 | 5 | 1.9s | very short | Brutal up close with a big shove; pellets fizzle out after about 200 pixels |
| **Burst Rifle** | 11 x 3 | 1.9 bursts | 24 | 1.7s | very long | Each pull fires a tight three-round burst |
| **Chip Cannon** | 38 | 0.9 | 3 | 2.2s | medium | Lobs a slow round that explodes and hits everything within 84 pixels |
| **Card Shooter** | 9 | 5.5 | 20 | 1.3s | long | Cards bounce off walls twice and cut through one enemy |
| **Neon Rail** | up to 75 | 1.4 | 4 | 2.0s | long | **Hold** to charge (0.8 seconds), **release** to fire a bolt through everything in its path. A quick tap fires at a quarter strength. The Pit Boss treats charging as a wind-up and will counter it |

- **Ammo:** R reloads. If you fire on an empty magazine it reloads by itself. Ammo boxes and the cashier top up **both** guns.
- **Out of spare ammo:** you can still reload, by "scrounging" a free magazine of loose rounds, but it takes 3 times as long.
- **Durability:** starts at 100 and wears with use, at a rate set so every kind of gun lasts about 140 magazines. At 0 the gun is **broken** and does half damage until repaired at a cashier (floors 5 and 10) or by a feature spin.
- **Picking up a gun:** press E on a gun on the floor. If your second slot is empty it goes there and you keep both. If both slots are full, the gun in your hands is dropped at your feet (with whatever ammo it had).
- **Looking at your guns:** stand on a gun and a card shows everything about it (how it plays, damage, fire rate, magazine, reload, range, durability, traits). Press **Tab** (or Esc / P) for the pause screen, which shows the same card for both guns you are carrying.

---

## 4. Loot tiers (rarity)

Every gun has one of nine rarities, lowest to highest:

| # | Tier | Colour | Damage multiplier | Trait slots | Chance per loot roll | Spin cost | "Worth" |
|---|---|---|---|---|---|---|---|
| 1 | Grey | grey | 1.00x | 1 | 60% | 50 | 50 |
| 2 | Blue | blue | 1.15x | 1 | 25% | 75 | 120 |
| 3 | Orange | orange | 1.30x | 2 | 9% | 113 | 300 |
| 4 | Red | red | 1.50x | 2 | 4% | 175 | 700 |
| 5 | Gold | gold | 1.75x | 3 | 1.5% | 250 | 1,500 |
| 6 | Heavenly | white, soft glow | 2.05x | 3 | 0.4% | 350 | 4,000 |
| 7 | Prismatic | turquoise, glows | 2.50x | 4 | 0.08% | 500 | 10,000 |
| 8 | Dark Matter | black, glows purple | 3.10x | 5 | 0.015% | 700 | 25,000 |
| 9 | Chippy | green and white, glows | 3.10x | 5 | 0.003% | 700 | 250,000 |

- **Chippy** has exactly the power of Dark Matter, is worth 10x the chips, and its skin is drawn in green and white chip stripes.
- **How rarity changes a gun:** damage gets the full multiplier. Fire rate gets a quarter of the bonus and magazine size gets 40% of it (so a Heavenly gun fires about 26% faster and holds about 42% more). Reload time is not changed by rarity.
- **"Worth"** is shown on the slot machine screen. Nothing can be sold yet, so it is only a displayed number for now.
- **Lucky rolls:** some sources roll with luck, which shifts the odds toward higher tiers. The Groom's drop is 2x lucky, a jackpot drop is 3x lucky and a boss's drop is 4x lucky (6x, plus a second gun, if the boss is your class's natural enemy: for Kenny that is the Speed Dealer).

| Roll | Grey | Blue | Orange | Red | Gold | Heavenly | Prismatic | Dark Matter | Chippy |
|---|---|---|---|---|---|---|---|---|---|
| Normal | 60% | 25% | 9% | 4% | 1.5% | 0.4% | 0.08% | 0.015% | 0.003% |
| 2x lucky | 50% | 26% | 12% | 6.7% | 3.2% | 1.1% | 0.27% | 0.06% | 0.016% |
| 3x lucky | 44% | 26% | 14% | 8.8% | 4.8% | 1.8% | 0.53% | 0.14% | 0.04% |
| 4x lucky | 39% | 26% | 15% | 10% | 6.2% | 2.6% | 0.83% | 0.25% | 0.08% |

### Where guns come from
- The **Groom** and every **boss** always drop one.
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

Press F (or click the button) to pay and spin. The base price depends on the gun's rarity (see the table above). The reels spin for 1.8 seconds, stop one at a time, and then the result is applied.

**Locks.** Click any trait reel or stat line (or press its number: 1-6 for reels, 7 8 9 0 for the four lines) to **lock** it. A locked reel or line is not re-rolled: it keeps exactly what it has. **Each lock multiplies the spin price by 1.5**, so two locks cost 2.25x, three cost about 3.4x, and so on. Locks stay on the gun until you unlock them. Hovering over a reel shows what its trait does.

**What a normal spin does**
- Every unlocked trait reel lands on a random trait, or lands **empty** 15% of the time.
- Every unlocked stat line is re-rolled between 0.85x and 1.30x. Low rolls are more likely than high ones; the average is about 1.03x.
- So a spin **can make the gun worse**. It is a gamble, and locks are how you protect what you like.

**Features** — the big win. The chance is **6%** on a gun with no features, and each feature a gun already has makes the next one 25% less likely (4.5%, then 3.4%, then 2.5%...). The machine shows the current chance. A feature:
- adds one trait slot, already filled (up to 6 slots),
- adds a permanent +10% to damage and magazine, and +5% to fire rate and reload speed,
- raises the rarity one tier,
- fully repairs the gun,
- and never lowers a stat line or empties a reel on that spin.

A Dark Matter gun cannot go higher by a normal feature; instead each feature on it has a 10% chance to turn it **Chippy**.

**Where the machines are:** one inside every bathroom (the safe place to spin), two or three out on the open casino floor (risky), one on the rest floor and four in the Ballers Club. They show as yellow dots on the minimap once you have seen them. The game does not pause while the menu is open, and walking away closes it. The purple and blue machines are decoration only.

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

**Drops from ordinary enemies:** 20% chance of an ammo box (2 magazines of rounds), 8% chance of a heart (+15 health), 2% chance of a gun.

**The cashier (rest floor and Ballers Club):**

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

Every enemy has a level shown over its head. An enemy's level is the floor's level (see the table in section 1), with a 20% chance of being one higher. Each level above 1 adds **+32% health, +11% damage and +20% chips**. The numbers below are for level 1. Every attack is warned by a red "!" and a shake before it lands.

| Enemy | Health | Speed | Behaviour | Chips (avg) |
|---|---|---|---|---|
| **Old Timer** | 34 | 50 (very slow) | Keeps about 290 pixels away and lobs a coin every 1.8 seconds (10 damage). From floor level 3 they throw three at a time. Backs away if you get close | 10 |
| **Drunk** | 48 | 104 | Staggers toward you in a weave. Within 185 pixels he winds up, then lunges fast in a straight line (16 damage), then is dazed for 0.9 seconds. Parry the lunge to stun him | 12 |
| **Card Shark** | 40 | 92 | Strafes around you at range and deals a fan of 5 cards (8 damage each). Every third attack is a sweeping stream of 9 cards | 14 |
| **Cocktail Waitress** (floor level 2+) | 38 | 118 (fast) | Circles you and lobs a drink at where you are standing. A warning circle shows where it lands 0.85 seconds later (12 damage), leaving a puddle for 4 seconds that slows and hurts | 14 |
| **High Roller** (floor level 3+, rare) | 150 | 66 | A tough elite. Throws two rings of 14 chips in every direction (9 damage each). Drops a lot of chips | 70 |
| **Bachelor** | 40 | 136 (fast) | Comes with the Groom. They circle in and punch (9 damage). 40% faster for 4 seconds when the Groom shouts; 25% faster for good once he is dead | 12 |
| **Security** | 170 | 150 (fast) | Stands at his post by a bathroom and ignores you until you come within 175 pixels or shoot him. Then chases and swings a baton (22 damage). Led more than 430 pixels away he walks back, healing fast | 40 |

**Walls hide you.** An idle enemy notices you within 430 pixels only if there is no wall between you (within 150 pixels it hears you anyway). Once it is after you it follows you through the maze.

**Packs, not spawns.** Ordinary enemies are placed in packs of 3 to 6 when the floor is built: at least 850 pixels from where you arrive, at least 400 pixels from each other, and away from the boss room door. Nothing ever respawns.

**Waking up.** Enemies mill about near where they were placed and ignore you until you come within 430 pixels or attack one. Waking one also wakes its friends within 260 pixels.

**Finding you.** If an enemy has a clear straight line to you, it walks straight at you. If a wall or furniture is in the way, it follows a path around it. Ranged enemies only start an attack when they can actually see you.

**Knockback and stun.** Revolver and shotgun hits, and explosions, shove ordinary enemies back. A parried melee attacker is stunned and takes 50% more damage.

---

## 11. The four boss rooms

All boss rooms are much bigger than the screen (26 to 30 tiles wide, 18 to 20 tall). The door seals when the fight starts. Health below is at level 1; bosses are the same level as their floor, so the second visit is far tougher (a level 8 Pit Boss has about 4,500 health and hits 77% harder). Every boss changes below half health (the Speed Dealer at 40%). Every boss leaves a gun behind.

### The Groom and his bachelor party (floors 1 and 6)
700 health, with 4 bachelors (7 on floor 6). His room is a wedding reception: banquet tables and two pillars.
- **Champagne spray** — a cone of 9 shots (10 damage each).
- **Corks** — three corks that bounce off the walls three times (13 damage).
- **"LET'S GOOO!"** — every 8 seconds the bachelors get 40% faster for 4 seconds.
- **Below half health ("OPEN BAR!!")** — every third attack he spins on the spot for 3.2 seconds spraying champagne in a two-armed spiral. Find the gap and move with it.

### The Speed Dealer (floors 2 and 7) — D28
950 health. Super fast: he never walks, he **darts**.
- **The house takes your chips.** While the fight lasts you lose chips every second: 3 a second at the start, rising by 0.4 a second every second (27 a second after a minute, capped at 60). A red warning shows the rate. When he dies he drops **half** of everything he took.
- **Dart and deal** — he zips to a new spot near you and throws a fan of 7 cards (10 damage each).
- **Slash** — if you are close he lunges straight through you (16 damage). **Parry it** and he is stunned.
- **The shuffle** — every fourth attack he deals the deck out in a spinning two-armed spiral for 2.6 seconds.
- **Below 40% ("ALL IN.")** — shorter pauses, a second slower fan behind every fan, and three arms on the spiral.
- He is the natural enemy of the Gambler, so **Kenny gets extra loot** from him: two guns, both luckier.

### Big Pharma (floors 3 and 8) — D27
1,050 health. A spell caster who keeps his distance and **teleports** every 6 seconds. His room has rows of pillars.
- **Pills** — three volleys of 5 pills that curve toward you (9 damage, and SLOWED).
- **Gas clouds** — three warning circles, then clouds that linger for 5.5 seconds, slowing and hurting anyone inside.
- **The prescription** — a fast purple bolt: 8 damage and WEAKENED for 6 seconds.
- **Below half health** he cannot be hurt for 1.6 seconds while he grows into a **giant pharmacist with laser eyes**:
  - **Eye beams** — two thin red warning lines appear either side of you for 1 second, then become beams that sweep across you (20 damage). Dash through one, or get behind a pillar: **walls block lasers**.
  - **The sweep** — one beam turning all the way round the room for 4.4 seconds, with rings of 12 pills on top.
  - Lasers cannot be parried.

### The Pit Boss (floors 4 and 9) — D29
1,400 health. His room has four big pillars.
- **Stomp** — a ring spreads across the floor out to 520 pixels (16 damage). Parry it or dash through it. When enraged he stomps twice.
- **Dice** — a fan of 9 dice that bounce off a wall once (10 damage each).
- **Charge** — he tracks you for 0.6 seconds, then rushes in a straight line (22 damage). **It cannot be parried.** If you get out of the way and he runs into a wall or pillar he is **stunned for 1.3 seconds** and takes 50% more damage.
- **Chip rain** — seven warning circles around you that go off about a second later (16 damage each).
- **The counter** — when he sees you winding up a chip throw or charging the Neon Rail (or on his own roughly every 9 seconds) he takes a glowing gold **COUNTER STANCE** for 1.2 seconds. Anything that hits him then does no damage and is thrown straight back at you.
- **Enraged** below half health: attacks every 1.2 seconds, 20% shorter wind-ups, 25% faster on his feet, a second wave of dice, more chip rain.
- **He drops no chips** and does not fill the jackpot meter.

**Safety net:** if you are in a boss room with no spare ammo during the fight, an ammo box drops near you every 8 seconds.

---

## 12. Blackjack

Tables are on the rest floor (5) and in the Ballers Club (10). Press E at a table.

- Pick a bet with Z / X (or the buttons): 5, 10, 25, 50, 100, 250, 500 or 1,000 chips. F deals.
- You and the dealer get two cards; one of the dealer's is face down.
- **1 Hit** takes a card. **2 Stand** ends your turn. **3 Double** doubles your bet, gives you exactly one more card, then stands (only on your first two cards, and only if you can afford it).
- Go over 21 and you bust and lose the bet. Otherwise the dealer draws until they have 17 or more. Closest to 21 wins.
- A win pays your bet again (1 to 1). A two-card 21 ("blackjack") pays 3 to 2. A tie returns your bet.
- Each hand uses a fresh, shuffled 52-card deck. There is no splitting or insurance yet.
- Leaving the table mid-hand counts as standing.

It is a side game for now: it only moves chips. It is not yet connected to floor themes or buffs.

---

## 13. Screen and controls

**Controls:** WASD or arrow keys move. Mouse aims. Left click shoots (hold to charge the Neon Rail). R reloads. **Shift dashes. Space parries (Slick: Focus). Q switches gun.** Slick only: hold F to charge a burst, hold G to charge a heal. Right click throws a chip; hold to wind up. The mouse wheel or C picks the chip. E uses things and closes menus. **Esc, P or Tab pauses** and shows both your guns and the controls (Esc closes a menu first if one is open). M mutes. At the gear slot machine: F spins, 1-6 lock reels, 7 8 9 0 lock lines. At the cashier: 1/2/3 buy. At a blackjack table: F deal, 1 hit, 2 stand, 3 double, Z/X change the bet. At the Ballers Club elevator: 1 cash out, 2 keep climbing. On the title screen: 1/2/3 or a click picks the character. The game also pauses by itself if you click away from it.

**On screen:**
- Top left: health bar, chip count, kill-boost stacks and timer, "SAFE ROOM" notice, SLOWED / WEAKENED timers, and the Speed Dealer's chip-drain warning.
- Top centre: jackpot meter; Kenny's jackpot-hit countdown; boss or Groom health bar.
- Top right: floor name and current objective, and under it (on fight floors) the **minimap**. The map starts black and fills in about 15 tiles around you as you explore. Walls are light, bathrooms blue, the boss room red, gear slot machines yellow, enemies red dots, security orange, the elevator grey (green once unlocked), and you are the blinking white dot. "Enemies left on this floor" is shown underneath.
- Bottom left: the gun in your hands (picture in its rarity's finish, name, ammo, durability) and under it the gun in your second slot.
- Bottom centre: the dash and parry bars (lit when ready).
- Bottom right: the six chips with the selected one framed.
- Once you have found the boss room, a red arrow at the screen edge points to its door. After it is cleared, a green arrow points to the elevator.
- **FEEDBACK button** (top left of the title and end screens; "SEND FEEDBACK" on the pause screen): opens a box to type a message of up to 2,000 characters and an optional name. SEND posts it to the owner's Google Form, along with which link was being played and the character and floor. Esc or CANCEL closes it. The game's keys are off while the box is open. The buttons do not show until the form is filled in, in `src/data/feedback.ts`.
- "[E] ..." prompts appear next to anything you can use.

---

## 14. Art and sound

The look is **bright toy-town Vegas**: light, saturated floors, circus-striped walls and thick dark outlines round everyone and everything. There are no image or audio files in the game: everything is made by code when the game starts. The only things brought in from outside are two free, open-licence fonts bundled with the game: Bungee (titles and big numbers) and Chakra Petch (everything else).

**Pictures** are pixel art at 32 pixels to a floor tile (twice the detail of v6 and earlier). Each is painted onto a small canvas, then shown with hard edges. Glows and shadows are the exception: they are smooth. The painters live in `src/assets/`:

- `paint.ts`: the shared paintbox (shading, outlines, pixel lettering, card suits). Light always comes from the top left; shadows lean violet rather than grey, so colours stay bright.
- `people.ts`: one "person painter" that takes a description (skin, hair, hat, outfit, and extras such as a walker, tray or cigar). Characters are 48 x 60 pixels with five frames: standing and a four-step walk. The three playable characters also have a back view, used when you aim up the screen. A new enemy look is one line in `LOOKS` in the manifest.
- `items.ts`: guns, chips, shots, pickups, effects and the crosshair. **Every gun is drawn separately for each rarity**, with its own finish: gold and Heavenly shine, Prismatic is rainbow, Dark Matter is black with a purple edge, Chippy is made of little poker chips.
- `scenery.ts`: carpets, floors, walls, tables, machines, signs and the title screen skyline.

**Floors** (`src/game/floorArt.ts`) are painted in one go when you arrive: ground, walls, gold trim, wall lamps, paintings, signs and crisp shadows. Nothing is darkened. The floor and wall colours change from floor to floor (turquoise with red walls, peach with blue, lilac with orange, lime with pink, then round again) and each boss room has its own floor. The two shades in each floor are kept close together so it does not flicker as you run. Past the edge of the building there is one flat violet, the same as the wall tops. **Nothing out there may move or have a pattern:** a sliding city there made the owner motion sick.

**The intro** (`src/game/TitleScene.ts`): LOOT, LOOT and SPINN drop in one at a time with chips flying, SPINN does a spin, then the characters slide up. It takes about 3 seconds, and a click or any key hurries it along.

**Easy to read in a fight:** all shots are drawn on top of everything, and nearly everything thrown at you has a white edge inside a dark outline, so it shows up on any floor colour. Tall machines, tables and pillars go see-through when you stand behind them. Being hit flashes red round the edges of the screen, not over all of it. The screen shake is half as strong as in v6.

**Effects:** muzzle flash and gun kick, hit sparks, smoke, blast rings, beaten enemies tumbling away, and chips flying up on a jackpot or a boss kill. All of it is only for show and changes no rules.

**Sounds** (`src/assets/manifest.ts`): about 30 effects, each a short recipe of beeps, slides and noise bursts played through the browser's audio system. There is no music yet.

**The asset manifest:** every picture and sound has a name (for example `char_kenny_0` or `prop_slot_0`) listed in one file, `src/assets/manifest.ts`. The rest of the game only ever asks for assets by name. To use a bought sprite pack, an entry is switched from "generated" to "file" with the path to the image, and no game code changes.

---

## 15. How the code is organised

**There is no backend.** The game is a set of static files that run entirely in the player's browser. There is no server, no accounts, no database and no saved progress. GitHub only hosts the files.

It is built in four layers, deliberately kept apart so that co-op can be added later:

| Folder | What it holds |
|---|---|
| `src/data/` | Every tuning number and content list: rarities, guns, traits, enemies, floors and themes, classes, prices. No rules |
| `src/sim/` | The **simulation**: all game rules. It knows nothing about the screen, keyboard, mouse or sound |
| `src/assets/` | The asset manifest, the pixel painters and the sound player |
| `src/game/` | The screens (title, game, end), the HUD and the menus. It draws what the simulation says and holds no rules |

**How one frame works**
1. The game screen reads the keyboard and mouse and turns them into a small **input command** ("move right, aiming here, firing, dash pressed").
2. The simulation advances in fixed steps of 1/60 of a second, however fast the screen is drawing. Each step takes the input command for each player and updates everything: players, enemies, shots, pickups, shockwaves, slot machines, spawns.
Firing a gun does not shake the screen (the owner found it tiring); only being hit, parries, explosions (lightly) and boss moments do. The picture is drawn at twice 1280 x 720 so text stays sharp.

3. The simulation writes a list of **events** ("shot fired", "enemy killed", "jackpot", "feature hit"). The screen reads that list to play sounds, shake the camera and show floating numbers.
4. The screen redraws every character and object at its current position.

**Why it is built this way**
- The world holds a **list of players**, never a single player. Enemies target the nearest living player; the jackpot is shared.
- Because the simulation only needs input commands in and gives events out, the same rules can later run on a server with several players' commands arriving over the internet.
- All randomness comes from one **seeded** generator, so the same seed and the same inputs always give the same run. That is what makes the automated tests repeatable.
- Menus are simulation actions too ("spin", "buy health"), so the result of a spin is decided by the rules, not by the screen.

**The maze** is laid out in `src/sim/maze.ts` (numbers: `MAZE` and `STASH` in `src/data/balance.ts`); `src/sim/map.ts` places the boss room, bathrooms and machines around it, and `src/game/mazeView.ts` draws the cracked walls and the floor arrows.

**Floors and themes:** the run is a list of floor descriptions in `src/data/floors.ts` (type, theme, size, enemy level, number of packs, which boss is in the boss room). Changing the run's length or which boss is where is a one-line edit there. A theme names which tiles to paint with and which enemies spawn. New sin industries are added as new themes and new entries in that list.

**Tools:** TypeScript, Phaser 4.3 (the game engine that draws and handles input), Vite (runs the local version and builds the published one).

**Checks that run before anything is called working**
- `npm test` — 87 automated rule checks (including mazes on every fight floor: everything reachable, no long slogs): endless mode, Slick's Focus (absorbing, the miss penalty, shrinking, security, burst and heal), Jimmy's buzz, cap and withdrawal, starting kit, movement, dash, parry, the two weapon slots, each gun's special behaviour, slot-machine locks, the Speed Dealer's chip drain, Big Pharma's debuffs and lasers, the sealed boss door, kill reward, Kenny's power, jackpot, chips, bathrooms and security, the slot machine and features, loot odds, cashier, the 10-floor structure, finite enemies, boss rooms (including that every floor of every layout is fully walkable), the Pit Boss counter, blackjack payouts over 2,000 hands, and an auto-player that cannot die, which must climb all ten floors and cash out on several maps (proving nothing can leave a run stuck).
- `npm run build` — checks the code for type errors and builds the published version.
- `npm run check:browser` — plays every floor in an invisible browser, fails on any error, and saves screenshots.

**Publishing:** every push to the `main` branch on GitHub triggers a workflow that runs the tests and publishes three things:

- **Main game** — https://bphaena.github.io/loot-loot-spinn/ — the link to share with friends. It only changes when the owner says to release an update.
- **Beta** — https://bphaena.github.io/loot-loot-spinn/beta/ — the newest changes, updated on every push, for the owner to test first. Its title screen says BETA.
- **Old versions** — `.../v1/`, `/v2/`, `/v3/` ... — each release stays playable forever at its own link. All of them are listed at https://bphaena.github.io/loot-loot-spinn/versions/.

**How a release works:** the file `versions.json` lists every released version (each one names a saved point in the project history) and says which one is the main game. Releasing an update means adding the next version to that list and pointing "main" at it. `scripts/build-site.mjs` rebuilds each listed version into its own folder.

---

## 16. Designed but not in the game yet

Plinko, weapons made of parts, side rooms behind doors, game-themed floors and their clear buffs, paying by holding items, feeding machines for better loot, bachelorette parties and Fremont performers, co-op, the online multiplayer hub and the #1-player all-gear wager, other sin industries, bought art packs, and music. (Jumping, fall damage and the teammate jump boost were removed from the design by the owner.) See `docs/CHECKLIST.md` for the status of each design item and `docs/DECISIONS.md` for every judgment call made so far.
