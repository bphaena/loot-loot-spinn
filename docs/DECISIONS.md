# Decisions and defaults

Every default or judgment call made while building, one line each. Tell Claude if you want any of them changed — almost all are a number or a line in `src/data/`.

## Open-question defaults from the brief (to be confirmed after Milestone 1)
- Q1 (hub wager "to beat…"): answered by owner: "beat the odds, hype up the crowd, and easily clear the next few floors." Not built yet (Milestone 7).
- Q2 Kenny: for 3 seconds after a kill, every hit is a guaranteed "jackpot" critical hit (2.5x damage) with a gold 777 flourish and sound.
- Q3 Slick, Q4 Jimmy: not built yet (Milestone 2); brief defaults will be used.
- Q5 Jackpot: a meter at the top of the screen fills with each kill; when full it pays a burst of chips and one loot drop, then the target grows 30%.
- Q6 Ammo/durability: guns have magazines, spare ammo and reloads; each shot wears the gun; at 0 durability it is "broken" and does half damage until repaired.
- Q7 Speed Dealer reading "cocaine-fueled blackjack dealer vibes": not built yet (Milestone 2).
- Q8 Camera: top-down with a height axis (jump, shadow, things can be in the air).

## Controls
- WASD (or arrows) move, mouse aims, left click shoots, R reloads, Space jumps, E uses/picks up, right click (or Shift) throws a chip, Q / mouse wheel picks the chip, F spins the gear slot machine, 1/2/3 buy at the cashier, M mutes. Blackjack: F deal, 1 hit, 2 stand, 3 double, Z/X lower/raise the bet.
- Owner decision: on-screen prompts stay as they are (no extra tutorial hints or controls overlay).

## Run structure (changed by owner 2026-12-16)
- A run is 10 floors: casino fight floors 1-4, a safe rest floor on 5, casino fight floors 6-9, and the Ballers Club on 10. There is no separate boss floor any more.
- Each fight floor has a **boss room**: a walled room with one door on its south side, somewhere in the far (top) part of the floor. Clearing everything in it unlocks the elevator. Owner chose the mix: the Groom and his bachelor party on floors 1-3 and 6-8, the Pit Boss on floors 4 and 9.
- The boss room is not shown until you find it. The minimap fills in as you explore (about 15 tiles around you); once you have seen the room it is marked red and an arrow points to its door.
- Boss-room enemies do nothing until a player steps into the room (or shoots them). They can follow you out.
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
- Enemies drop chips; 20% chance of an ammo box, 8% a health heart (+15 HP), 2% a weapon. Pickups vanish after 40 seconds (weapons never vanish).

## Cashier (D20)
- Health +25 for 30 chips, ammo (3 magazines) for 30 chips, full repair for 1 chip per durability point.

## Pit Boss (D29)
- 1100 HP at level 1 (floor 4); about 1,830 HP and +30% damage at level 4 (floor 9). Attacks: floor shockwave (jump over it), a fan of dice, and a charge. Faster and angrier below half health.
- Counter: when he sees you winding up a chip throw (or on his own every ~9 seconds) he takes a glowing gold "COUNTER STANCE" for 1.2 seconds. Anything that hits him during it does no damage and is thrown back at you (wound-up chips come back harder).
- He drops no chips and does not fill the jackpot meter.
- Safety net: during a boss-room fight, a player in the room with no spare ammo gets an ammo box every 8 seconds.
- His room has four pillars. He is wider than a tile, so he paths with extra clearance to avoid getting wedged.

## Tech
- Phaser 4.3, Vite 8, TypeScript 7. Art is 16-pixel-scale pixel art drawn in code and shown at 3x; sound effects are synthesized. No music yet.
- Game rules run at a fixed 60 steps per second, separately from drawing, with a seeded random generator.
