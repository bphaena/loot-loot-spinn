# LOOT LOOT SPINN — how the current game works

The game as it stands on the **Crazy-OneShot** branch. The main game link is still v6; its write-up is in that version's history. Every number here lives in `src/data/` and can be changed on request.

---

## 1. The story and the run

You won ten million chips. **Big Casino** called it a "machine malfunction" and had you thrown in the trash. There is a gun in the trash. You go back in.

| Floor | What it is | Boss |
|---|---|---|
| 1 | The Penny Slots (always first, the gentlest) | The Groom |
| 2, 3, 4 | The Gift Shop, The Spa, The Drag Brunch, in the order you choose | Clawdia, Deep Tissue, Anita Jackpot |
| 5 | The All-You-Can-Eat Buffet: safe, with the rollercoaster | none |
| 6, 7, 8 | The High-Limit Room, The Wellness Clinic, The Magic Show, in the order you choose | The Speed Dealer, Big Pharma, The Great Vanisho |
| 9 | The Counting Room | The Pit Boss |
| 10 | The Penthouse | **Big Casino** |
| Roof | The Ballers Club: cash out (you win) or keep climbing | none |

- The elevator lets you **pick which themed floor is next** while there is a choice.
- On a fight floor: fight, collect chips, play machines, find the boss room. Its door seals until the fight is over. Beating the boss opens the elevator.
- **Enemies never respawn**, so the chips on a floor are limited. You do not have to clear a floor.
- Bosses deal less damage on floors 1 to 3 (56%, 70% and 85% of full) so a new player gets far enough to learn. Ordinary guests do not go easy on you.
- **Floors are big**: 126 x 84 squares on floor 1 up to 162 x 106 (the screen shows about 27 x 15). Boss rooms are 34 x 22 to 42 x 28. When nobody is after you, you walk 80% faster.
- **Some packs stand guard over a slot machine**, with two extra guests and, from floor 2, an elite among them. The higher you climb, the further a pack's call for help carries.
- Each guest drops less than before the maps grew, because there are about 1.3 to 1.9 times as many of them.
- **Big Casino heckles you** over the speakers as you arrive.
- The world **freezes while you play a machine**, so you can enjoy the spin.
- The full intro plays once. After that a run starts with one key press.

### How long it takes
Measured with a playing bot, not with people, in small samples:
- **Since the maps grew a second time**, a run to the roof by a bot that cannot die takes 52 to 61 minutes of play, not counting time at the machines. It was 37 to 42 before. The figures below are from before that.
- **Strong play** wins about half its runs, in 36 to 50 minutes. Losses are spread over floors 1 to 8.
- **Going straight for the bosses with few spins** wins less often and still takes about 40 minutes. The 20-30 minute perfect run the owner asked for was reached before the maps were made twice as big; it is not reached now.
- **Slow, thorough play** takes 62 to 74 minutes.

### Endless mode
Past the roof, enemy health multiplies by 1.24 **every floor** (damage by 1.045), prices and chips grow too, and every fight floor has a **House Rule** against you: Happy Hour (everyone 30% faster), Surge Pricing (machines cost 60% more), No Free Lunch (kills and hearts do not heal), Mind the Glass (you take 40% more damage), Full House (half again as many guests), VIP Night (three times the elites), Resort Fee (lose 1% of your chips every 5 seconds), Thick Skin (35% more health). The question is how far your build can go.

---

## 2. The player

100 health, 205 pixels a second (a tile is 48), half a second of safety after a hit, 5% critical chance for 2.2x damage. You start with 500 chips and a Grey Pistol.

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
- **Walls, pillars, furniture and slot machines** block you, every shot, and laser beams.
- **Card tables** block walking, but shots (yours and theirs) fly over them.

### Debuffs
- **SLOWED:** you move at 60% speed. From puddles, gas clouds and Big Pharma's pills.
- **WEAKENED:** your hits do 60% damage for 6 seconds. From Big Pharma's purple bolt.

### Kill reward (everyone gets this)
Each kill:
- heals **2 health**, and
- adds one **boost stack** for 4 seconds (up to 3 stacks; a new kill refreshes the timer). At 3 stacks you have **+20% move speed and +25% fire rate**; fewer stacks give a proportional share. When the timer runs out all stacks are lost.

### Kenny — Gambler
For **3 seconds after any kill, every hit Kenny lands is a "jackpot hit"**: a guaranteed critical for 2.2x damage, shown as a gold "777" number with its own sound, and a gold aura around Kenny. This applies to bullets and thrown chips. Chaining kills keeps the window open. He gets extra loot from the Speed Dealer.

### Slick — Counter: Focus
Slick has **Focus** instead of the normal parry.

- **Space** puts up a gold ring around him, a bit wider than a parry, for **4 seconds**. Every enemy shot that touches it is **absorbed** (not sent back) and adds 1 to his **count**, up to 40. A melee hit or a shockwave that lands during Focus is blocked like a parry (the attacker is stunned and hit back) and adds 3. Purple attacks still cannot be blocked.
- **Hold F to charge a burst**, then let go: an explosion around him (190 pixels). Each count spent does 90% of one shot from the gun in his hands (at least 10).
- **Hold G to charge a heal**, then let go: 1.5 health per count spent.
- A full charge takes 1 second and spends the whole count. Letting go early spends that share: **half a charge spends half the count for half the effect**.
- **The costs.** After a Focus that caught something he waits 1.2 seconds. After one that caught **nothing** he waits **5 seconds**. Each use on the same floor lasts 0.3 seconds less than the one before (4.0, 3.7, 3.4 ... down to 1.2). And every **9th use on a floor**, three **security guards** appear nearby and chase him without ever giving up. The HEAT pips at the bottom of the screen count toward it. A new floor resets all of this.
- His count carries over between floors. He gets extra loot from the Pit Boss.

### Jimmy — Addict: buzz
- **Every kill adds 1 buzz.** Each point of buzz is +1.2% damage, +0.5% fire rate and +0.3% move speed, and it does not wear off.
- **Every hit he takes costs 2 buzz** (puddle and gas ticks count too).
- **The cap is the floor.** He can never hold more buzz than the number of enemies the floor started with (shown as "BUZZ 18 / 60"). Buzz above the next floor's cap is trimmed when he arrives.
- **The craving clock** gives him **24 seconds** to get a kill; every kill refills it. It **stops while a menu is open**, runs at about a third speed during a boss fight, and is off on the rest floor and the Ballers Club. It does **not** stop in a bathroom or on a cleared floor.
- **Withdrawal.** If the clock runs out he loses **half his buzz**, moves 30% slower, deals 40% less damage and takes 50% more, until his next kill. A rest floor also ends it.
- He has the normal parry. He gets extra loot from Big Pharma.

---

## 3. The slot machines

Machines are how you get stronger. Every fight floor has at least one LUCKY 7s and one GUNSMITH plus others, marked gold on the map. Prices below are for floor 1; they climb a little faster than chip drops do. **A machine never gets dearer the more you play it**: sit there as long as your chips last.

| Machine | Bets | What it does |
|---|---|---|
| **LUCKY 7s** (low risk) | 35 / 100 / 300 | Three reels of three, five winning lines, WILDs. Wins charms, chips, health, ammo, free spins or a jackpot. Two of a kind on a line can be **held** and the third reel spun again for half the bet. Never more than 5 losses in a row. Bigger bets win better charms |
| **THE GUNSMITH** (you decide) | 80 | Each reel is a **part of your gun**. Lock the ones you like (each lock: price x1.5). Take the new parts or keep the old ones. Locking nothing gives better rolls. A FEATURE (9%, or 14% with nothing locked) lifts every part and opens an extra slot |
| **BUFFET BONANZA** (swingy) | 40 / 120 / 360 | Eight or more of a dish gets eaten, new food falls, chains build a multiplier. 4 chains: a charm. 6 chains: a gun. 4 dinner bells: 5 free spins |
| **CHIP DROP** (you pick) | 75 | Plinko with one of your gun's parts. Tourist risk cannot lose; Degenerate risk swings from 2 rarities down to 7 up |
| **WHEEL OF MISFORTUNE** | first free, then 100 | 16 slices: mostly good. Tax, ambush and skull are not |
| **HELL'S BELLS** (terrible idea) | 120 chips, 35% of your health, or your spare gun | Cursed charms, guns far above your floor, +15 max health, an ambush, or **three 6s: THE ONE-ARMED BANDIT**, a super boss |
| **VAULT CRACKER** (high roller, floor 3 up) | 90 / 270 / 700 | Hold and spin. Coins stick, each new one resets you to 3 spins. Filling the vault pays 25 times the bet |

**The mini games.** Three games you play with your hands: the round keeps going while it is on screen and you decide when it ends. Every fight floor has one of them on top of its slot machines (floor 1 DUMPSTER DIVE, floor 2 THE GETAWAY, floor 3 RAT RACE, then round again), and the rest floor and the roof have all three. Bets are 50 / 150 / 450.

| Game | What you do | Odds |
|---|---|---|
| **DUMPSTER DIVE** | Click trash bags. Each clean one raises what you hold; F takes it. Dig up a raccoon and it is all gone. Pick 6, 8 or 11 raccoons in 20 bags (keys 1 to 3) | Pays back about 74% on average wherever you stop, at most 50 times the bet. Half the time one bag hides a charm, which you keep only if you get out |
| **THE GETAWAY** | The multiplier climbs while you drive. F bails out with the money. Still in the car when the cops catch you: nothing | You are still driving at x2 about 37% of the time, at x15 about 5%. Bailing at x15 or later adds a charm, at x40 a gun; x60 is the end of the road. 16% of the time the car does not start |
| **RAT RACE** | Back one of five rats (x1.4 to x14). They stop to sniff things. You have one cheese: press F when yours stops and it runs again | With no cheese it pays back 35 to 55%, with a well timed one about 80%. GARY (x14) also wins a charm |

They have a bonus bar, feed the pots and offer DOUBLE OR NOTHING like the machines do. Their golden round pays on the average of the bets that earned it. Holding F does not replay them.

**What keeps you spinning**
- **The bonus bar.** Every paid spin lights a bulb on that machine (4 to 10 bulbs). A full row sets off its golden spins, which are free and cannot go badly: 7 HEAVEN (5 free spins, wins doubled), MASTERWORK (parts far above the floor), ALL YOU CAN EAT, GOLDEN BALL, GOLDEN WHEEL (no bad slices), THE DEVIL OWES YOU (cannot lose), INSIDE JOB (the vault starts half full). The count also shows above the machine on the floor.
- **Three pots** (MINI, MAJOR, GRAND) grow with every spin on every machine for the whole run. Each has a "must drop by" number and always drops before it.
- **DOUBLE OR NOTHING.** After a chip win, press R (red) or B (black). It is a fair coin, up to 5 times.
- **Hold F** and it keeps spinning, about two and a half times faster.
- LUCKY 7s, BUFFET and VAULT pay back roughly 75% of the chips you put in, plus charms and guns on top. The others mostly pay in gun parts and power.

Press F to hurry any animation. The **house jackpot** meter at the top fills with kills and pays chips and a prize.

---

## 4. Guns and parts

You carry **two guns** (Q switches). Eleven kinds:

| Gun | Damage | Shots / s | Magazine | Reload | How it plays |
|---|---|---|---|---|---|
| **Pistol** | 14 | 4.6 | 12 | 1.0s | Steady, accurate, extra critical chance |
| **Revolver** | 40 | 1.8 | 6 | 1.5s | Goes through one enemy and shoves |
| **SMG** | 6.5 | 12 | 34 | 1.4s | Bullet hose that gets wilder as you hold it |
| **Shotgun** | 9 x 7 | 1.35 | 5 | 1.8s | Brutal up close, useless far away |
| **Burst Rifle** | 12 x 3 | 2 | 24 | 1.6s | Three-round bursts, long range |
| **Chip Cannon** | 42 | 1 | 4 | 2.0s | Slow round that explodes |
| **Card Shooter** | 10 | 5.5 | 20 | 1.2s | Cards bounce twice and cut through one enemy |
| **Neon Rail** | 84 | 1.5 | 4 | 1.8s | Hold to charge, release to pierce everything |
| **Roulette Ripper** | 13 | 1.15 | 4 | 1.9s | A bouncing wheel that keeps cutting |
| **Champagne Sprayer** | 3.6 | 18 | 64 | 1.5s | Short-range spray that pushes enemies back |
| **Karaoke Mic** | 24 | 2.3 | 10 | 1.3s | A widening wall of sound |

- Every gun is a frame plus **four parts**: barrel, trigger, magazine and ammo, and up to **two extras** opened by features. There are 40 parts. Many change how the gun behaves: shots that come back, explode, steer, freeze, burn or jump as lightning.
- Each part has its own rarity, from Grey to Dark Matter (and Chippy). The gun's colour follows its parts. **POWER** is one number for comparing guns.
- **Part quality depends mainly on the floor, not on luck** (`TIER_ROLL`). Luck decides which parts you get. That is how "how you play, not how well" is kept.
- Out of ammo you can still reload by scrounging, 2.5 times slower. Guns wear out and can be repaired.

## 5. Charms

46 in all, kept for the whole run. You are always offered a choice of three, or chips instead. 36 are ordinary, 5 are **cursed** (only from Hell's Bells: a big gift with a price) and 5 are **ride exclusives** (only from the rollercoaster).

---

## 6. Enemies

About 25 kinds of guest and staff, and each floor has its own mix. Examples: tourists who blind you with cameras, plush toys, towel boys, cannonballers, backup dancers, statues that move when you look away, assistants sawn in half who keep fighting, pharma reps who heal the others, riot guards you must get behind, drones and loan sharks. Glowing **elites** are tougher and drop more: Comped (loaded with chips), Wired (fast), Unstable (explodes), Insured (first five hits do nothing).

## 7. Bosses

Every boss has a trick, and shooting alone is slow. The boss bar always says what to do. **No two bosses share a big attack**, and every attack that fills the room leaves a way out you can reach in time. A very strong gun cannot end a boss in seconds: the faster a boss is already losing health, the less each extra hit does, and no hit takes more than 3% of its health.

| Boss | The trick | Attacks to learn |
|---|---|---|
| The Groom | His bachelors take hits for him. Thin out the party | A marching wall of toasts with one gap; rides a champagne bottle off the walls. **The bouquet**: stand in the gold circle when it lands and he is stunned for 1.6 seconds; miss it and it bursts into petals |
| Clawdia (claw machine) | Armoured. Throw a chip at her to open the hatch | A claw that hunts you, falling prize capsules, TILT |
| Deep Tissue (masseur) | Steam protects him. Bait his charge through a cold pool | Strips of hot towels across the floor. **Sauna**: the whole room cooks and only the cold pools are safe, then he charges you in your pool (which is just where you want him) |
| Anita Jackpot (drag star) | Armoured outside her spotlight. Stand in it and she comes to take it back | The dance floor lights up square by square, on the beat |
| The Speed Dealer | Takes your chips every second. He crashes after a big shuffle | Deals walls of cards you slip through; rolls curtains of dice. **Double down**: he puts 40% of what he took from you in a circle for 4.6 seconds. Stand in it for 1.5 seconds in all to get the lot back, while he deals cards at you |
| Big Pharma | Smash the drip bags that heal and shield him. Hide from lasers behind pillars | TAKE ONE DAILY: the room in columns, only some are safe |
| The Great Vanisho | After the shuffle only the real one has a shadow | A cage of cards with one gap; swords that hang, then fall on you |
| The Pit Boss | Bait his charge into a wall. Do not hit him while he glows gold | Ground stomps, dice, chip rain. **The safe**: about every 15 seconds its shadow follows you, then stops and it drops. Lead him under it and he is stunned for 1.8 seconds. Below half health he calls two |
| **Big Casino** | Bodyguards first, then he plays by casino rules | A waterfall of coins, paylines across the floor, a shoe of chips. **The big drop** (last phase): giant plinko balls bounce down the whole room, with a circle wherever one will land |
| The One-Armed Bandit | Armoured until he pulls his own arm. Unload then to jam him | Payout columns |

---

## 8. Special rooms

Walk in, the door locks, beat the game, take the prize. Floor 1 has two, other fight floors up to three. Every room is 32 x 20 squares, bigger than the screen. Guests in there are tougher the higher you climb, and **no gun can melt them**: each can only lose about half their health a second (elites a third, the Bouncer a twelfth). Run out of spare bullets and somebody throws you some.

- **The 21 Club:** every guest wears a card. Beat cards that add up to **exactly 21**. Go over and it is a bust: the pit crew comes in. Three hands, three busts and you are out. After the first hand the cards **swap owners** every 7 seconds (they shake and turn blue first) and the dealer deals rows of cards across the room, with gaps to slip through. No busts pays double.
- **Live Roulette:** be on the colour that is called when the ball lands. Fourteen balls, faster and faster, and the squares shrink.
- **VIP Room:** four rounds of elites, and THE BOUNCER in the last one. From floor 6 he brings his brother. Two charms and a gift bag.
- **The Hot Seat:** stand in the moving spotlight until the bar is full. The light **shrinks** as the bar fills, the crowd **throws drinks** at you, guests keep coming, and stepping out drains the bar. After 90 seconds you are booed off.
- **Floor features:** hot tubs heal but slow you, disco lights, gift bags, free samples that are mostly good for you, magic hats.
- **Bathrooms:** safe, guarded, and the doors wrap around like Pac-Man.
- **Blackjack** on the rest floor and the roof. Naturals pay 3 to 2, the dealer stands on 17.
- **The cashier** sells health, ammo and repairs, and can swap a part between your two guns.

## 9. The High Roller Coaster (floor 5)

An on-rails shooting ride. Aim and shoot, W/S lean, Shift ducks under signs. Hits build a combo up to x5. Do not shoot grandma. 8,000 points is bronze (1 prize), 18,000 silver (2), 32,000 gold (3). Prizes are charms found nowhere else. One ride per visit.

## 10. Learning the game

There is no tutorial level. Short hints appear the first time something matters and **never again** on that computer. Machines have their rules printed on them, bosses say their trick on the bar, and gold and red arrows point to machines and the boss.

## 11. Controls

WASD move, mouse aims, left click shoots, right click throws a chip (hold for a harder throw), wheel or C picks the chip, Shift dash, Space parry (Slick: Focus), R reload, Q switch gun, E use, Tab / Esc / P pause, M music and sound. Slick: hold F to burst, G to heal. Machines: F spins, A/D bet, E leaves; other keys are on the machine.

## 12. Art and sound

All pictures, sounds and music are generated by the code; no bought art. Characters and objects are drawn small, then smoothed and shaded to four times the detail (`src/assets/finish.ts`). Rooms are painted with rugs, lamps, signs and pictures (`src/game/floorPaint.ts`) and lit by machines, lamps, shots and explosions (`src/game/lighting.ts`). Everything goes through `src/assets/manifest.ts`, so bought art can replace it later. The one outside item is the free lettering **Anton** (open licence, in `src/assets/fonts/`). Adding `?fast` to the web address draws at half sharpness for slow computers.

---

## 13. How the code is organised

**There is no backend.** The game is a set of static files that run entirely in the player's browser. There is no server, no accounts and no database. The browser itself remembers your best floor, your best ride and which hints you have seen. GitHub only hosts the files.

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

**Sets and second palettes** (`src/game/sets.ts`): every themed floor has one big painted centrepiece (a giant roulette wheel, a toy-town road rug, raked sand, a light-up dance floor, a royal flush, an eye test, a star chart, a giant banknote, and a picnic blanket on the rest floor). It is flat paint, so it changes nothing about where you can walk; bigger floors get more of them. The Penny Slots, the Spa, the Magic Show and the Counting Room each have a second set of colours, worn about half the time and fixed for the whole run. Each themed floor also has one extra piece of furniture, listed in its `decor` in `src/data/floors.ts`.

**Floors and themes:** the run is a list of floor descriptions in `src/data/floors.ts` (type, theme, size, enemy level, number of packs, which boss is in the boss room). Changing the run's length or which boss is where is a one-line edit there. A theme names which tiles to paint with and which enemies spawn. New sin industries are added as new themes and new entries in that list.

**Tools:** TypeScript, Phaser 4.3 (the game engine that draws and handles input), Vite (runs the local version and builds the published one).

**Checks that run before anything is called working**
- `npm test` — over 130 automated rule checks (about 15 seconds): the machines and their odds, every floor and boss trick, the ride, endless mode, the characters, and three complete runs up the tower played by a bot.
- `npm run build` — checks the code for type errors and builds the published version.
- `npm run check:browser` — opens the real game in an invisible browser: the story, the menus, the feedback box, every machine and mini game, every floor and boss, the ride and both endings. Fails on any error and saves screenshots.

**Publishing:** every push to the `main` branch on GitHub triggers a workflow that runs the tests and publishes three things:

- **Main game** — https://bphaena.github.io/loot-loot-spinn/ — the link to share with friends. It only changes when the owner says to release an update.
- **Beta** — https://bphaena.github.io/loot-loot-spinn/beta/ — the newest changes, updated on every push, for the owner to test first. Its title screen says BETA.
- **Old versions** — `.../v1/`, `/v2/`, `/v3/` ... — each release stays playable forever at its own link. All of them are listed at https://bphaena.github.io/loot-loot-spinn/versions/.

**How a release works:** the file `versions.json` lists every released version (each one names a saved point in the project history) and says which one is the main game. Releasing an update means adding the next version to that list and pointing "main" at it. `scripts/build-site.mjs` rebuilds each listed version into its own folder.

---

## 14. Designed but not in the game yet

Paying by holding out items, feeding machines, Fremont street performers, co-op, the online hub and the #1-player wager, floors outside the casino (bars, strip clubs, meth labs), bought art. See `docs/ROADMAP.md`.
