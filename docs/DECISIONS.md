# Decisions and defaults

Every default or judgment call made while building, one line each. Tell Claude if you want any of them changed — almost all are a number or a line in `src/data/`.

## Open-question defaults from the brief (to be confirmed after Milestone 1)
- Q1 (hub wager "to beat…"): **no default — not built, will ask.**
- Q2 Kenny: for 3 seconds after a kill, every hit is a guaranteed "jackpot" critical hit (2.5x damage) with a gold 777 flourish and sound.
- Q3 Slick, Q4 Jimmy: not built yet (Milestone 2); brief defaults will be used.
- Q5 Jackpot: a meter at the top of the screen fills with each kill; when full it pays a burst of chips and one loot drop, then the target grows 30%.
- Q6 Ammo/durability: guns have magazines, spare ammo and reloads; each shot wears the gun; at 0 durability it is "broken" and does half damage until repaired.
- Q7 Speed Dealer reading "cocaine-fueled blackjack dealer vibes": not built yet (Milestone 2).
- Q8 Camera: top-down with a height axis (jump, shadow, things can be in the air).

## Controls
- WASD (or arrows) move, mouse aims, left click shoots, R reloads, Space jumps, E uses/picks up, right click (or Shift) throws a chip, Q / mouse wheel picks the chip, F spins the gear slot machine, 1/2/3 buy at the cashier, M mutes.

## Run structure
- A Milestone 1 run is 3 floors: casino floor → rest floor → boss floor (Pit Boss). Beating the Pit Boss wins.
- The casino elevator unlocks when the Groom (bachelor party mini boss) is beaten. Gold arrows on screen point to the Groom and then to the elevator.
- Elevators are at the top of each floor; you arrive at the bottom. Press E at an open elevator to go up.
- Each run uses a random map layout.

## Height, jumping, fall damage
- Jumping dodges ground-level attacks: enemy shots, melee swings, the Pit Boss shockwave.
- Card tables are low obstacles: they block walking, but you can jump onto and over them.
- Fall damage exists now (falls over 90 pixels hurt; a "boosted" fall is halved) but a normal jump can never trigger it. It becomes real with the teammate boost in Milestone 6.

## Bathrooms and security
- Each casino floor has 1 or 2 bathrooms (75% chance of 2), on the west and/or east wall.
- The Pac-Man wrap: the glowing teal door at the back of a bathroom (in the outer wall) drops you at the matching door on the opposite side of the map. If there is only one bathroom, the opposite door is a bare door in the far wall.
- Safe room rules: enemies cannot enter, nothing can damage you inside, and shots cannot fly in or out.
- One Security guard is posted outside each bathroom. He ignores you until you come close or attack him, chases you with a baton, and returns to his post (healing) if you lead him too far away.
- Each bathroom contains a gear slot machine (a safe place to spin). There is also one out on the open floor and one on the rest floor.

## Enemies
- Old Timer: slow, keeps distance, lobs coins from a coin bucket.
- Drunk: staggers side to side, winds up, lunges hard, then is dazed for a second.
- Bachelors: fast pack of 4 that circles in and punches; speed up when the Groom shouts "LET'S GOOO!" and when he dies.
- The Groom (mini boss): sprays champagne in a cone, rallies the bachelors, always drops a weapon.
- Random spawns (Old Timers and Drunks) appear away from you every few seconds, up to 14 at once, and their level rises the longer you stay on a floor.
- Enemy level raises health (+30%/level), damage (+15%/level) and chips dropped (+25%/level).
- Enemies telegraph every attack with a red "!" and a shake.

## Kill reward (D17)
- A kill heals 4 HP and gives a 4-second boost stack (up to 3 stacks; at 3: +20% speed, +25% fire rate).

## Chips as a weapon (D21)
- Six chip values: 1 white, 5 red, 25 green, 100 black, 500 purple, 1000 gold. Damage: 4 / 9 / 18 / 36 / 80 / 130.
- Throwing a chip spends it. A chip that misses lands on the floor and can be picked back up; a chip that hits is gone.
- Holding right click winds up the throw (0.6s): 2.5x damage, faster, pierces 2 enemies. This is the game's "wind-up / charge attack" that the Pit Boss counters.
- If you can't afford the selected chip, the biggest one you can afford is thrown.

## Loot and the gear slot machine (D24–D26)
- Four weapon types exist: Pistol, Revolver, SMG, Shotgun. You carry one weapon; press E on a dropped weapon to swap (your old one drops).
- Owner change (2026-12-16): the "White" tier is renamed **Heavenly** and moved above Gold. Order is now Grey, Blue, Orange, Red, Gold, Heavenly, Prismatic, Dark Matter, Chippy. This overrides the brief's appendix.
- The stats belong to the position on the ladder, not the name: Gold now has the 5th-tier numbers and Heavenly the 6th-tier numbers. Heavenly keeps the white colour and has a soft warm-white glow (about half the strength of the Prismatic / Dark Matter / Chippy glow), added at the owner's request.
- Rarity raises stats (Grey 1.0x … Dark Matter and Chippy 3.1x) and the number of trait slots (1,1,2,2,3,3,4,5,5). Drop weights: 60 / 25 / 9 / 4 / 1.5 / 0.4 / 0.08 / 0.015 / 0.003.
- Chippy has the same power as Dark Matter, is worth 10x the chips, and its skin is drawn in green/white chip stripes. "Worth" is shown on the machine; selling does not exist yet.
- Using the gear slot machine puts your equipped weapon on its screen. A spin costs 40 chips x a rarity multiplier (Grey 40 … Dark Matter 200).
- A spin re-rolls every trait reel (15% chance a reel lands empty) and every stat line (damage, fire rate, magazine, reload) between 0.85x and 1.30x, weighted toward the low end. **A spin can make the weapon worse — it is a gamble.**
- Feature: 7% chance per spin. It adds a trait slot (max 6), adds a permanent +12% stats, raises rarity one tier, fully repairs the gun, and never lowers a line or empties a reel. From Dark Matter a feature has a 10% chance to turn the gun Chippy.
- Ten traits: High Roller, Hot Streak, Deep Pockets, Quick Hands, Lucky 7, Piercing, Ricochet, Bloodsucker, Chip Magnet, Sturdy. Duplicates stack.
- The game does not pause while a menu is open (so it will still work in co-op). Walking away closes the menu.

## Drops
- Enemies drop chips; 14% chance of an ammo box, 8% a health heart (+15 HP), 2% a weapon. Pickups vanish after 40 seconds (weapons never vanish).

## Cashier (D20)
- Health +25 for 30 chips, ammo (3 magazines) for 30 chips, full repair for 1 chip per durability point.

## Pit Boss (D29)
- 1100 HP. Attacks: floor shockwave (jump over it), a fan of dice, and a charge. Faster and angrier below half health.
- Counter: when he sees you winding up a chip throw (or on his own every ~9 seconds) he takes a glowing gold "COUNTER STANCE" for 1.2 seconds. Anything that hits him during it does no damage and is thrown back at you (wound-up chips come back harder).
- He drops no chips and does not fill the jackpot meter.
- Safety net: on a boss floor, if you have no spare ammo, an ammo box appears every 8 seconds so the fight cannot dead-end.

## Tech
- Phaser 4.3, Vite 8, TypeScript 7. Art is 16-pixel-scale pixel art drawn in code and shown at 3x; sound effects are synthesized. No music yet.
- Game rules run at a fixed 60 steps per second, separately from drawing, with a seeded random generator.
