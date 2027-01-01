# Decisions and defaults

Every default or judgment call made while building, one line each. Tell Claude if you want any of them changed — almost all are a number or a line in `src/data/`.

## Crazy-OneShot: the big build (2026-12-30)
The owner asked for a game 5 to 10 times the size in one go (section 10 of the brief). Judgment calls made without asking, because they said to go nuts:
- Lives on the `Crazy-OneShot` branch. The main game, the beta link and `versions.json` are untouched.
- **The world freezes while you are at a machine or in a menu**, so spinning is never a punishment. In online co-op this will need rethinking.
- Slots are required by arithmetic, not by a key: enemies get tougher faster than an unimproved gun can keep up with, and machines are the main way to improve.
- **Luck decides which parts and charms you get; the floor decides how strong they are.** Prizes are a choice of three. LUCKY 7s never loses three times in a row.
- Each paid spin makes that one machine 20% dearer, so players look for the next one instead of camping.
- The old gear slot machine became THE GUNSMITH and guns became parts (Update C). Plinko became CHIP DROP (Update D). Swapping a part between your two guns is at the cashier.
- Loose gun parts do not drop on the floor: parts come from machines and whole guns.
- Three themed floors come before the rest floor and three after it, and the player picks the order.
- The story intro plays once per browser; hints show once ever.
- Endless multiplies enemy health every floor rather than adding levels, and adds a House Rule per floor.
- The super boss (The One-Armed Bandit) comes from Hell's Bells and the wheel's skull. It is meant to be survivable and very well paid.
- Floors 1 to 4 deal less damage, because first runs were ending too early.
- Boss armour is never total: brute force works, slowly, so nobody gets stuck.
- Balance was tuned with hundreds of bot runs, not with people. Expect to change numbers after the owner plays.
- Lettering is the free font Anton, bundled so it looks the same on every computer.

## Open-question defaults from the brief (to be confirmed after Milestone 1)
- Q1 (hub wager "to beat…"): answered by owner: "beat the odds, hype up the crowd, and easily clear the next few floors." Not built yet (Milestone 7).
- Q2 Kenny: for 3 seconds after a kill, every hit is a guaranteed "jackpot" critical hit (2.5x damage) with a gold 777 flourish and sound.
- Q3 Slick, Q4 Jimmy: not built yet (Milestone 2); brief defaults will be used.
- Q5 Jackpot: a meter at the top of the screen fills with each kill; when full it pays a burst of chips and one loot drop, then the target grows 30%.
- Q6 Ammo/durability: guns have magazines, spare ammo and reloads; each shot wears the gun; at 0 durability it is "broken" and does half damage until repaired.
- Q7 Speed Dealer reading "cocaine-fueled blackjack dealer vibes": built that way (white-haired, red-nosed dealer in a red vest who darts about throwing cards).
- Q8 Camera: top-down. The height axis (jumping) was removed by the owner on 2026-12-17; see below.

## Controls
- WASD (or arrows) move, mouse aims, left click shoots, R reloads, Shift dashes, Space parries, Q switches gun, E uses/picks up, right click throws a chip, mouse wheel or C picks the chip, Esc / P / Tab pause, M mutes. Slot machine: F spin, 1-6 lock reels, 7 8 9 0 lock lines. Cashier 1/2/3. Blackjack: F deal, 1 hit, 2 stand, 3 double, Z/X bet.
- Owner decision: on-screen prompts stay as they are (no extra tutorial hints or controls overlay).

## Second round of owner changes (2026-12-17)
The owner beat the game in about 15 minutes and found it trivially easy. Their requests and what was decided:
- **Jump removed, replaced by parry** (owner chose "Replace jump"). Jumping, fall damage and the teammate jump boost (D18) are out of the design. Card tables are now low cover: they block walking but shots fly over.
- **Dash on Shift** (owner asked): about 100 pixels in 0.15s, 0.8s cooldown, cannot be hurt for 0.2s. Because Shift is now dash, chip throwing is right click only.
- **Parry on Space**: 0.2s window, 0.6s cooldown on a miss, none on a hit. Sends shots back for 5x damage, stuns melee attackers, stunned enemies take +50%. Some attacks (Pit Boss charge, lasers, floor circles) cannot be parried, so dash stays necessary. These rules were my design; the owner only asked for "a parry mechanic".
- **Pause** on Esc / P / Tab, and automatically when the window loses focus. Pause is a screen-side feature (it stops the rules from advancing); in online co-op it will need rethinking.
- **Two weapon slots** (owner asked), Q to switch. Each gun carries its own ammo. Ammo boxes and the cashier fill both. The slot machine, repairs and durability apply to the gun in your hands.
- **Viewing stats and traits** (owner asked): a card when standing on a gun, and both guns on the pause screen.
- **Guns all played the same** (owner): now eight kinds with a distinct mechanic each (pierce and knockback, spread that blooms, short-range pellets, bursts, explosions, wall bounces, hold-to-charge). Four of the eight are new: Burst Rifle, Chip Cannon, Card Shooter, Neon Rail.
- **Slot machine locks** (owner asked, with the 1.5x per lock example): any reel or line can be locked; each lock multiplies the spin price by 1.5. Locks stay on the gun.
- **"I just kept spinning a revolver"**: spinning was too cheap and features too common. Spin prices now climb much faster with rarity (50 for Grey up to 700 for Dark Matter), each feature makes the next 25% less likely, and a feature gives +10% stats instead of +12%.
- **Enemies more interesting, some bullet hell** (owner): three new ordinary enemies (Card Shark, Cocktail Waitress, High Roller), Old Timers throw triple coins on later floors, and new attack building blocks: fans, rings, spirals, streams, homing shots, warning circles that leave puddles or clouds, and turning laser beams.
- **Boss rooms bigger, more interesting, harder, with the other boss types** (owner): rooms are 26-30 by 18-20 tiles with a layout per boss; the door seals during the fight (which also fixes bosses following you out and being shot from the doorway); every boss has several attacks and a second phase. Big Pharma (D27) and the Speed Dealer (D28) are built. Order: Groom, Speed Dealer, Big Pharma, Pit Boss, then the same four again at floor level.
- **Speed Dealer chip loss** (D28 "the longer you're in his room, the more chips you lose"): 3 chips a second rising by 0.4 per second, capped at 60. My addition: he drops half of what he took when beaten, so the fight is a race rather than a pure tax.
- **Bane bonus** (D27-D29 "yields him extra loot"): the class a boss is the bane of gets a luckier drop plus a second gun. Works now for Kenny vs the Speed Dealer; Slick and Jimmy get theirs when they exist.
- **Big Pharma second phase**: he is briefly invulnerable while growing. Walls and pillars block his lasers, so his room has rows of pillars.
- **Overall difficulty**: enemy health +32% and damage +11% per level (was 22 / 10), packs of 3-6 (was 2-5), kill heal 2 (was 4), faster and harder-hitting basic enemies, bosses at the floor's level. One dial for the whole game is in `src/data/balance.ts` (`DIFFICULTY`). Nobody has played this version yet, so these numbers are a first guess.
- Co-op note: when one player starts a boss fight, any living players outside the room are pulled in next to them.
- Mirrors in Big Pharma's room (tried in v4, 2026-12-17): removed by the owner after playing. His room is back to pillars only; lasers are dodged by dashing or hiding behind a pillar.
- Bug fixed (owner found it on floor 3, 2026-12-17): the High Roller's chip rings left white chips worth 0 lying on the floor that did nothing when picked up. Only chips a player threw now land on the floor.
- Bug fixed: standing in a puddle used to make you briefly immune to everything else. Puddles and clouds now hurt on their own timer.

## Update A: endless mode, Slick, Jimmy (2026-12-17, released as v6)
Owner's decisions: endless mode after floor 10; Slick's Focus (4-second ring absorbing shots into a count, hold to charge a burst or a heal, half charge = half the count for half the effect), which replaces the original D15 wording; Focus is "a slightly better parry", a miss costs a much longer cooldown, it gets shorter the more it is used on a floor, and overuse brings three security guards; Jimmy's stat is called "buzz", capped per floor by how many enemies the floor has; withdrawal if he goes too long without a kill, with menus and boss fights stopping or slowing the clock.

My calls where the owner did not specify (all numbers are in `src/data/balance.ts`, `ENDLESS`, `SLICK`, `JIMMY`):
- I read "it should be a slightly better parry... spawns 3 security guards" as being about Slick's Focus, not Jimmy (it followed the Jimmy paragraph).
- Endless: the Ballers Club elevator opens a choice (cash out / keep climbing) instead of a second elevator. +8 enemy levels and +50% loot luck per lap. Cashing out at any Ballers Club counts as a win.
- Focus: ring radius 62 (parry is 46). It also blocks melee hits and shockwaves like a parry (+3 count), so it is never worse than a parry. Absorbed shots are not reflected. Unparryable attacks stay unblockable. Cooldown 1.2s after a catch, 5s after a miss. Each use on a floor is 0.3s shorter, down to 1.2s. Security arrives on every 8th use on a floor; the guards never return to a post. Uses on safe floors do not count.
- Count: max 40, kept between floors. Burst (hold F): 190-pixel blast, each count worth 0.9 of one shot of the held gun (min 10). Heal (hold G): 1.5 health per count. Full charge is 1 second.
- Buzz: +1.2% damage, +0.5% fire rate, +0.3% speed per point. Cap = enemies the floor started with; excess is trimmed on arriving at a floor.
- Owner change (2026-12-17, before first trying the beta): every hit Jimmy takes also reduces his buzz. I set it at 2 buzz per hit (`JIMMY.buzzLostPerHit`); the owner did not give a number.
- Craving clock: 20 seconds, reset by any kill and on arriving at a floor. Stops in menus (not in bathrooms, by the owner's "can't spend too long in a safe room"), runs at 0.35 speed in a boss fight, off on the rest floor and Ballers Club.
- Withdrawal: lose half the buzz once, then -30% speed, -40% damage, +50% damage taken until the next kill. A rest floor clears it.
- Character select is on the title screen; "run again" keeps the character.

## Run structure (changed by owner 2026-12-16)
- A run is 10 floors: casino fight floors 1-4, a safe rest floor on 5, casino fight floors 6-9, and the Ballers Club on 10. There is no separate boss floor any more.
- Each fight floor has a **boss room**: a walled room with one door on its south side, somewhere in the far (top) part of the floor. Clearing everything in it unlocks the elevator. Owner chose the mix: the Groom and his bachelor party on floors 1-3 and 6-8, the Pit Boss on floors 4 and 9.
- The boss room is not shown until you find it. The minimap fills in as you explore (about 15 tiles around you); once you have seen the room it is marked red and an arrow points to its door.
- Boss-room enemies do nothing until a player walks into the room. They cannot be hurt from outside, and the door seals for the fight.
- Floors are 100x66 tiles (floors 1-2), 110x72 (3-4) and 120x80 (6-9). The first version's floor was 52x34.
- Free-standing wall sections break up the hall. Each keeps a 2-tile gap from everything else, so nothing can be sealed off (an automated test checks every floor is fully walkable).
- Enemies are finite: 12 packs on floor 1 rising to 26 on floor 9, each pack 2-5 Old Timers and Drunks, placed at least 850 pixels from where you arrive. Nothing respawns. "Enemies left on this floor" is shown under the minimap.
- Enemies stay near where they were placed until a player comes within 430 pixels or attacks them; waking one wakes its friends within 260 pixels.
- Enemies now find their way around walls and furniture instead of pushing into them.
- Enemy level equals the floor's level (1-8), with a 20% chance of +1. Scaling per level is now +22% health, +10% damage, +25% chips (was 30 / 15 / 25) because the run is much longer.
- Groom party size: 4 bachelors on floors 1-2, 5 on floor 3, 6 on floors 6-8. The Pit Boss is level 1 on floor 4 and level 4 on floor 9.
- Open-floor gear slot machines: 2 on floors 1-3, 3 from floor 4. Each bathroom still has one.
- Winning: ride the elevator from floor 9 into the Ballers Club, then use the "CASH OUT" door at the top of the club. You can stay in the club as long as you like first.
- The Ballers Club has four gear slot machines, a cashier and two blackjack tables. The rest floor on 5 also has a blackjack table, so blackjack can be tried without beating the whole run.
- Elevators are at the top of each floor; you arrive at the bottom. Press E at an open elevator to go up.
- Each run uses a random map layout.

## Blackjack (new)
- One fresh 52-card deck per hand. Dealer stands on 17. Blackjack pays 3 to 2. You can hit, stand, or double (double your bet, take exactly one card). No splitting or insurance yet.
- Bets: 5, 10, 25, 50, 100, 250, 500, 1000 chips. Starts on 25.
- Leaving the table mid-hand counts as standing, so a bet is never lost or left hanging.
- It is a side game for now: winnings are just chips. It is not yet tied to floor themes or buffs (that is Milestone 3).

## Ammo and wear (changed for the longer run)
- If you have no spare ammo at all you can still reload: you "scrounge" a free magazine, but it takes 3 times as long. This is so a run can never dead-end with no ammo and no chips. Spare ammo still matters because normal reloads are 3x faster.
- Ammo boxes drop 20% of the time (was 14%) and give 2 magazines (was 1.5).
- Guns wear half as fast (0.06 per shot, about 1,670 shots) because repairs are only sold on floors 5 and 10.
- The Pit Boss still drops no chips, but now leaves a weapon (4x lucky), since the run continues after him.

## Loot luck (fixed)
- "Lucky" rolls were far too generous in the first version (a jackpot drop was usually Gold or better). Luck now shifts the odds gently: for a 3x lucky roll, Grey 44%, Blue 26%, Orange 14%, Red 9%, Gold 4.8%, Heavenly 1.8%, Prismatic 0.5%, Dark Matter 0.14%, Chippy 0.04%.

## Bug fixed
- After jumping onto a card table and stepping off the edge you could land overlapping it and be frozen in place. Fixed; a test covers it.

## Bathrooms and security
- Each casino floor has 1 or 2 bathrooms (75% chance of 2), on the west and/or east wall.
- The Pac-Man wrap: the glowing teal door at the back of a bathroom (in the outer wall) drops you at the matching door on the opposite side of the map. If there is only one bathroom, the opposite door is a bare door in the far wall.
- Safe room rules: enemies cannot enter, nothing can damage you inside, and shots cannot fly in or out.
- One Security guard is posted outside each bathroom. He ignores you until you come close or attack him, chases you with a baton, and returns to his post (healing) if you lead him too far away.
- Each bathroom contains a gear slot machine (a safe place to spin). There is also one out on the open floor and one on the rest floor.

## Enemies
- The entries below are the original Milestone 1 notes; the current numbers are in the "Second round of owner changes" section above and in `docs/HOW_IT_WORKS.md`.
- Old Timer: slow, keeps distance, lobs coins from a coin bucket.
- Drunk: staggers side to side, winds up, lunges hard, then is dazed for a second.
- Bachelors: fast pack of 4 that circles in and punches; speed up when the Groom shouts "LET'S GOOO!" and when he dies.
- The Groom (mini boss): sprays champagne in a cone, rallies the bachelors, always drops a weapon.
- Enemies telegraph every attack with a red "!" and a shake.

## Kill reward (D17)
- A kill heals 2 HP (was 4 before 2026-12-17) and gives a 4-second boost stack (up to 3 stacks; at 3: +20% speed, +25% fire rate).

## Chips as a weapon (D21)
- Six chip values: 1 white, 5 red, 25 green, 100 black, 500 purple, 1000 gold. Damage: 4 / 9 / 18 / 36 / 80 / 130.
- Throwing a chip spends it. A chip that misses lands on the floor and can be picked back up; a chip that hits is gone.
- Holding right click winds up the throw (0.6s): 2.5x damage, faster, pierces 2 enemies. This is the game's "wind-up / charge attack" that the Pit Boss counters.
- If you can't afford the selected chip, the biggest one you can afford is thrown.

## Loot and the gear slot machine (D24–D26)
- Eight weapon types exist (see HOW_IT_WORKS section 3). You carry two; press E on a dropped weapon to take it.
- Owner change (2026-12-16): the "White" tier is renamed **Heavenly** and moved above Gold. Order is now Grey, Blue, Orange, Red, Gold, Heavenly, Prismatic, Dark Matter, Chippy. This overrides the brief's appendix.
- The stats belong to the position on the ladder, not the name: Gold now has the 5th-tier numbers and Heavenly the 6th-tier numbers. Heavenly keeps the white colour and has a soft warm-white glow (about half the strength of the Prismatic / Dark Matter / Chippy glow), added at the owner's request.
- Rarity raises stats (Grey 1.0x … Dark Matter and Chippy 3.1x) and the number of trait slots (1,1,2,2,3,3,4,5,5). Drop weights: 60 / 25 / 9 / 4 / 1.5 / 0.4 / 0.08 / 0.015 / 0.003.
- Chippy has the same power as Dark Matter, is worth 10x the chips, and its skin is drawn in green/white chip stripes. "Worth" is shown on the machine; selling does not exist yet.
- Using the gear slot machine puts your equipped weapon on its screen. A spin costs 50 chips x a rarity multiplier (Grey 50 … Dark Matter 700) x 1.5 for every lock.
- A spin re-rolls every trait reel (15% chance a reel lands empty) and every stat line (damage, fire rate, magazine, reload) between 0.85x and 1.30x, weighted toward the low end. **A spin can make the weapon worse — it is a gamble.**
- Feature: 6% chance per spin, 25% less likely for every feature the gun already has. It adds a trait slot (max 6), adds a permanent +10% stats, raises rarity one tier, fully repairs the gun, and never lowers a line or empties a reel. From Dark Matter a feature has a 10% chance to turn the gun Chippy.
- Ten traits: High Roller, Hot Streak, Deep Pockets, Quick Hands, Lucky 7, Piercing, Ricochet, Bloodsucker, Chip Magnet, Sturdy. Duplicates stack.
- The game does not pause while a menu is open (so it will still work in co-op). Walking away closes the menu.

## Drops
- Enemies drop chips; 20% chance of an ammo box, 6% a health heart (+15 HP), 2% a weapon. Pickups vanish after 40 seconds (weapons never vanish).

## Cashier (D20)
- Health +25 for 30 chips, ammo (3 magazines) for 30 chips, full repair for 1 chip per durability point.

## Pit Boss (D29)
- 1,400 HP at level 1; he is level 4 on floor 4 and level 8 on floor 9. Attacks: floor shockwave (parry or dash), bouncing dice, an unparryable charge that stuns him if he hits a wall, and chip rain. Faster and angrier below half health.
- Counter: when he sees you winding up a chip throw or charging the Neon Rail (or on his own every ~9 seconds) he takes a glowing gold "COUNTER STANCE" for 1.2 seconds. Anything that hits him during it does no damage and is thrown back at you (wound-up chips come back harder).
- He drops no chips and does not fill the jackpot meter.
- Safety net: during a boss-room fight, a player in the room with no spare ammo gets an ammo box every 8 seconds.
- His room has four pillars. He is wider than a tile, so he paths with extra clearance to avoid getting wedged.

## Tech
- Feedback button (owner asked 2026-12-17; owner chose a Google Form over email or GitHub): testers type in a box inside the game and it posts straight to the form, so they never leave the game and need no account. The button is on the title, pause and end screens, not on the playing screen. The game also sends which link was played, the character and the floor; it never asks for an email. Google does not tell the game whether the form accepted the message, so "Sent" means it left without a network error. No limit on how often someone can send.
- Screen shake (owner: shaking when shooting gave them a headache, 2026-12-17): firing a gun no longer shakes the screen at all, and explosions (Chip Cannon, Slick's burst) shake far less. Being hit, parrying, boss stomps and boss deaths still shake.
- Sharp text (owner reported blurry text, 2026-12-17): the picture is drawn at twice 1280 x 720 (`RES` in `src/game/main.ts`) and each scene's camera zooms by the same amount, so game code still works in 1280 x 720. All text is drawn at full resolution and smoothed. Trait names on the slot machine reels are white on a dark strip instead of dark text with a dark outline.
- Main / beta / old versions (owner asked 2026-12-17): the main link serves the released version named by `"main"` in `versions.json`; `/beta/` serves the newest code on every push; every release keeps a frozen link (`/v1/`, `/v2/`...); `/versions/` lists them. All work still goes to the one git branch `main`; "beta" and "main game" are published folders, not git branches (simpler, and nothing can drift apart). A release happens only when the owner says so. v1 = Milestone 1, v2 = ten floors, v3 = dash/parry/four bosses, v4 = mirrors (the main game when this was set up, since that was already what the main link showed).
- Phaser 4.3, Vite 8, TypeScript 7. Art is 16-pixel-scale pixel art drawn in code and shown at 3x; sound effects are synthesized. No music yet.
- Game rules run at a fixed 60 steps per second, separately from drawing, with a seeded random generator.

## After the owner played Crazy-OneShot (section 11 of the brief, 2026-12-30)
- Machines: playing one no longer makes it dearer. A price that climbs tells you to leave, which is the opposite of what was asked. Bets were cut to about half so you spin more often.
- Every machine got a visible promise (the bonus bar) and the run got three pots that must drop before a printed number, so the next spin always matters.
- DOUBLE OR NOTHING is a truly fair coin.
- LUCKY 7s may now lose up to 5 times in a row (was 2): with five lines it wins more often, and the promise is printed on the machine.
- Bosses and ordinary guests have their own difficulty dials (`BOSS_TUNE`, `GUEST_TUNE` in `src/data/balance.ts`) on top of `DIFFICULTY`.
- Damage to a boss is worth sharply less past about 2% of its health per second, and one hit takes at most 3%. This keeps late boss fights at 20 seconds or more whatever gun you find.
- Bigger maps made walking dull, so you move 65% faster when nobody is after you.
- Run length: twice the space and more spinning pushed a strong run to 36-50 minutes. Space and spinning were asked for later than the 20-30 minutes, so they won. Fewer floors would bring it back; ask the owner.

## New boss moves (2027-01-01)
- The owner asked for "a new boss move/gimmik in some spots", small, built on what is there. Five bosses got one new move each (the Groom, Deep Tissue, the Speed Dealer, the Pit Boss, Big Casino). The other five are unchanged, and so is how every boss looks.
- Four of the five can be turned against the boss (catch it, get your money, bait his charge, lead him under it), so a new move is a chance as well as a danger.
- Bot fights showed the first version made these bosses easier, because a boss standing still is not attacking. They now keep attacking during the move, and the stuns are short. Fights take about as long as before.
- The sauna timer grows with the walk to the nearest pool, and the plinko balls with the size of the room, so bigger boss rooms do not break them.

## Going back (2027-01-01)
- The owner said the version where you start by being thrown out on the street is their favourite, and every version since was worse. The game is back to that build, exactly as it was. The neon art, the bright art and the maze maps are out (they remain in the project history).
- There were two versions with that opening. The later one is used, because it is the one on the owner's private page and it answers the notes in section 11 of the brief.

## Mini games (owner asked for "more fun mini games", 2027-01-01)
- Read as casino games in the machines' style, added next to the seven machines. No machine was changed or made rarer.
- All three are about a choice made while the round is running (stop or go on, when to throw), because the machines only ask you to choose before the spin.
- One per fight floor, always the same order, so the first three floors show all three. All three stand on the rest floor and the roof.
- They pay back more chips than the slots (about 75 to 80% against 40%) but hand out fewer charms and guns, so the slots stay the way to get stronger.
- Rounds cannot be left half way, and holding F does not replay them: a held key would bail out or throw the cheese by itself.
- In THE GETAWAY how close the police look means nothing, and the screen says so.

## New sets and palettes (2027-01-01; owner: "a new set here, a new color pallet there", "keep it small")
- Four floors got a second palette instead of a new look: blue Penny Slots, cherry-blossom Spa, big-top Magic Show, copper Counting Room. The original colours still turn up about half the time.
- Centrepieces are flat paint, never obstacles. The pale ones are faded into the floor so white shots still show up on them.
- New furniture joins the old lists (gumball machine, mannequin, stone lantern, mirror ball, shark tank, skeleton, birdcage, open safe). It blocks the way exactly like the furniture it stands in for.

## Bigger maps, harder challenge rooms (owner asked 2027-01-01: "EXPAND the map sizes and challenge rooms so they're actually difficult and spacious")
- Fight floors have about 1.75 times the floor space, with the same layouts and looks. The mazes stay out. Boss rooms, the rest floor, the penthouse and the roof keep their size.
- Packs grew with the space, and some of them now guard slot machines, so the extra room has a point.
- Every guest drops less (`dropScale` 0.55 to 0.32). Without that, more guests meant twice the charms and the bosses fell over.
- Challenge rooms went from 22 x 14 to 32 x 20. Same four games; each got one or two new twists instead of being replaced.
- A strong gun used to finish the VIP Room in about 11 seconds without a scratch. Guests in challenge rooms now have a limit on how fast they can lose health (`grit` in `src/data/rooms.ts`).
- The Hot Seat has a 90 second limit, so nobody can stand there collecting chips for ever.
- Pharma Reps come one at a time in challenge rooms and are never the Bouncer: two of them healed each other for ever and the door never opened.
- Runs are about 40% longer. Fewer floors would bring that back; ask the owner.
