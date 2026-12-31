# LOOT LOOT SPINN — Game Brief

You are building a game called **LOOT LOOT SPINN** for me. Read this whole file before doing anything. It contains my complete design. Nothing in it is optional: some things are scheduled for later milestones, but every item must end up in the game, and the code you write now must leave room for all of it.

The appendix at the bottom is my original idea in my own words. If anything in the organized sections disagrees with the appendix, or leaves something from it out, the appendix wins. Tell me when that happens.

---

## 0. How to work with me

- I can't code. You write 99% of this, including the art and sound. Never ask me to edit code or files by hand.
- When you need me to do something (click a setting, run a command, playtest), give me exact steps: exact menu names, exact commands, exact addresses. One step at a time, then wait for me.
- Ask me questions instead of assuming. One question at a time. The exception is Milestone 1: for anything in section 5 (Open questions), use the listed default, record it in `docs/DECISIONS.md`, and keep building. Ask me about those after Milestone 1 is playable.
- Explain things in plain language. I can read a little code but I can't write it.
- Before you tell me something works, run the build and your automated checks yourself. If you can load the game in a headless browser and confirm there are no console errors, do that too.

### Files you must create and keep current

- `CLAUDE.md`: short project summary, the commands to run/build/test, and a pointer to this file, so any future session picks up where the last one left off.
- `docs/CHECKLIST.md`: every design item below (D1, D2, ...) with a status of not started / in progress / done. Update it every time you finish something. This is how we make sure nothing gets dropped.
- `docs/DECISIONS.md`: every default or judgment call you make, one line each, so I can review and change them.

### GitHub

- This folder is already a clone of my repo: `https://github.com/bphaena/loot-loot-spinn` (GitHub username `bphaena`, branch `main`).
- Everything goes through that repo. Commit in small, working steps with plain-English messages and push to `main` after each one. Never force-push. Never commit passwords, keys or tokens.
- Set up a GitHub Actions workflow that builds the game and publishes it to GitHub Pages on every push to `main`, so the latest version is always playable at `https://bphaena.github.io/loot-loot-spinn/`. I have already set the repo's Pages source to "GitHub Actions". Make sure the build uses the right base path for that address.

---

## 1. Technical decisions (already made)

- **Platform:** runs in a web browser on desktop. Keyboard and mouse.
- **Stack:** TypeScript, Phaser (latest stable version; check its current docs rather than relying on memory, since the API changes between major versions), Vite for the dev server and build.
- **View and art style:** top-down 2D pixel art in the spirit of Enter the Gungeon, **with a height axis**: characters can jump, have a shadow on the ground, and can be up in the air. This is required so the teammate jump boost and fall damage (D17) work.
- **Art and sound:** you generate all of it (drawn in code or generated sprite sheets, synthesized sound effects). Keep every asset behind a single asset manifest so I can later swap in bought sprite packs without touching game code. Characters and enemies must be readable at a glance.
- **Architecture for later multiplayer:** co-op and an online hub come in later milestones. From day one, never assume there is exactly one player. Keep game rules separate from rendering and input so the simulation can later run on a server.
- **Tuning:** put all balance numbers (damage, health, drop rates, prices, rarity weights) in data/config files, not scattered through the code.
- **Money:** chips are in-game currency only. No real-money purchases, no cash-out, ever.

---

## 2. The concept

A game like **Risk of Rain**, but with **slot machines and plinko instead of barrels**. You kill enemies to save up for jackpots, and you are **climbing a dungeon** floor by floor.

The floors are different **sin industries**: casinos, bars, strip clubs, meth labs, and so on. We start with casino floors only, plus a boss floor and a rest floor.

The name of the game is **LOOT LOOT SPINN**.

---

## 3. Full design

### Floors and structure

- **D1. Dungeon climb.** The run is a climb upward through floors.
- **D2. Sin-industry floor themes.** Casinos, bars, strip clubs, meth labs, etc. Start with: casino floors, a boss room/floor, and a rest room/floor. The other themes come later (Milestone 8) but the floor system must support themes from the start.
- **D3. Bathrooms as safe rooms.** Main floors have bathrooms that are safe rooms, up to two per floor. Walking in one side of a bathroom and out the other "pulls a Pac-Man" and puts you on the other side of the map.
- **D4. Security.** Special mobs called "security" are always posted outside a bathroom.
- **D5. Between-floors area / multiplayer hub.** Between floors there is an area with gambling and mini games. This is probably where the cashiers go. It is the multiplayer hub, where you can gamble with anyone on any floor. The #1 player in the game can put all his gear on the line to beat... (my sentence was cut off here; see Open question Q1. Do not invent the rest.)

### Core loop

- **D6. Fight, then spin.** Fight enemies, then spin for prizes (loot / power-ups) and chips.
- **D7. Slot machines and plinko replace barrels.** Where Risk of Rain has barrels and chests, this game has slot machines and plinko boards.
- **D8. Save up for jackpots.** Killing enemies builds toward jackpots.
- **D9. Games in safe rooms.** You can play other games inside safe rooms.
- **D10. Game-themed fights on the floors.** Each floor's fight is themed around a casino game.
- **D11. Themed-clear buffs.** Clearing a floor a certain way can buff the next time you play that game. Example: shooting only 21 times on a blackjack floor.

### Enemies

- **D12. Casino people.** Enemies are just people you'd find in a casino, with different levels and random spawns. Different types act differently and do different things.
- **D13. Enemy ideas (all of these, plus more in the same spirit):**
  - Old person
  - Drunk
  - Bachelor parties, with a groom mini boss
  - Bachelorette parties, with a bride mini boss
  - The costumed street performers that walk around Fremont Street in Las Vegas
  - Security (see D4)

### Playable characters

- **D14. Kenny — Class: Gambler.** Every hit is a jackpot after a kill.
- **D15. Slick — Class: Counter.** Enemies killed per floor give buffs. Buffed for the first 10% of the round, so better kill fast!
- **D16. Jimmy — Class: Addict.** Boosts perma stack.

### Rules for everyone

- **D17. Kill reward.** After a kill you get a little health and a speed / fire-rate boost.
- **D18. Teammate jump boost.** Running at a teammate and timing your jumps right, they can boost you super high into the air, and you have 50% fall damage reduction. (This means the game has jumping, height and fall damage.)
- **D19. Feed the machines.** You get better loot by throwing items and chips (money/gold) into machines.
- **D20. Cashier exchange.** You can change chips for health, ammo, durability repairs, etc. (This means weapons use ammo and equipment has durability.)
- **D21. Chips as a weapon.** Chips can be thrown as a weapon. Higher-value chips do more damage, and different values are different colors.
- **D22. Paying.** To pay for something you just hold your payment in your hand. Overpaying with items gives change. Betting with items is all or nothing.
- **D23. Starting kit.** You start with 500 chips and a grey pistol.

### Loot

- **D24. Rarity tiers, lowest to highest:**
  1. Grey
  2. Blue
  3. Orange
  4. Red
  5. Gold
  6. Heavenly (white). *Changed by me on 2026-12-16: this tier was "White" and sat below Gold. This overrides the appendix.*
  7. Prismatic (turquoise, glowy)
  8. Dark Matter (black, glowy)
  9. Chippy (green/white, glowy). Same power as Dark Matter but worth 10x the chips. Very rare. The skin should look like it's made of chips.
- **D25. Gear slot machine.** Put equipment directly into a slot machine and it shows up on the screen, with the weapon's trait slots and stats appearing as reels and lines that spin.
- **D26. Features.** Sometimes a spin triggers a feature, which is really good: it adds trait slots to the equipment, increases its stats, and raises its rarity some.

### Bosses

Each boss is the natural enemy ("bane") of one class.

- **D27. Big Pharma.** Natural bane of the Addict, but yields him extra loot. A debuffer and spell caster. Second phase: it becomes a giant pharmacist that shoots laser beams out of its eyes.
- **D28. Speed Dealer.** Super fast. Bane of the Gambler, yields him extra loot. Cocaine-fueled blackjack dealer vibes. The longer you're in his room, the more chips you lose.
- **D29. Pit Boss.** Bane of the Counter. Can do a Smash Bros-style counter to wind-up or charge attacks. He drops no chips.

### Presentation

- **D30. Art.** See section 1. I may buy asset packs later; build so they can be swapped in.

---

## 4. Build order

Build in this order. Do not start a milestone until the one before it is playable, pushed, and live on the Pages link. Nothing below is cut; it is only sequenced.

### Milestone 1 — First playable (do this now)

A solo run I can play start to finish in the browser:

1. Title screen with the name LOOT LOOT SPINN, then straight into a run as **Kenny** (D14, using the default in Q2).
2. Start with 500 chips and a grey pistol (D23). Move, aim with the mouse, shoot, reload, jump (the height axis exists from the start).
3. One **casino floor** with randomly spawned enemies that have levels (D12): old person, drunk, a bachelor party with a groom mini boss, and security (D13, D4). Each type must behave visibly differently.
4. Kill reward: a little health plus a speed / fire-rate boost (D17). Enemies drop chips.
5. Chips can be thrown as a weapon, with color by value and more damage for higher values (D21).
6. Up to two **bathroom safe rooms** with the Pac-Man wrap, each with security outside (D3, D4).
7. At least one **gear slot machine**: put the pistol in, see its trait slots and stats as spinning reels, pay chips to spin, with a rare feature that adds a slot, raises stats and bumps rarity (D25, D26). All nine rarity tiers exist in the data with their colors and glow, even if the top ones are extremely rare for now (D24).
8. A **jackpot meter** that fills from kills and pays out (D8).
9. A **rest floor** with a cashier where chips buy health, ammo and durability repairs (D2, D20).
10. A **boss floor** with the **Pit Boss**, including his counter move and no chip drop (D29).
11. Win and death screens with a "run again" button.

### Milestone 2 — All three classes and all three bosses

Slick and Jimmy (D15, D16), a character select screen, Big Pharma and Speed Dealer (D27, D28), and the bane / extra-loot relationship for each class and boss.

### Milestone 3 — Game-themed floors and plinko

Floors themed around specific casino games (D10), the themed-clear buffs such as 21 shots on a blackjack floor (D11), plinko boards (D7), and playable games inside safe rooms (D9).

### Milestone 4 — Economy

Holding payment in hand, change for overpaying with items, all-or-nothing item bets (D22), and throwing items and chips into machines for better loot (D19).

### Milestone 5 — Full enemy roster

Bachelorette parties with a bride mini boss, the Fremont Street costumed performers, and more casino people in the same spirit (D13).

### Milestone 6 — Co-op

Online co-op, the teammate jump boost, and fall damage with the 50% reduction (D18).

### Milestone 7 — Between-floors multiplayer hub

Cashiers, mini games, gambling with anyone on any floor, and the #1 player wagering all his gear (D5). Ask me Q1 before building the wager.

### Milestone 8 — More sin industries

Bars, strip clubs, meth labs and further themes (D2), each with its own enemies and machines.

### Milestone 9 — Art and sound pass

Replace placeholder art and audio, including any packs I buy (D30).

---

## 5. Open questions

For Milestone 1, use the defaults and log them in `docs/DECISIONS.md`. After Milestone 1 is playable, ask me these one at a time.

- **Q1.** My sentence about the hub was cut off: "the #1 in the game can put all his gear on the line to beat". To beat what? **Answered 2026-12-16:** "beat the odds, hype up the crowd, and easily clear the next few floors." (So: the #1 player can wager all his gear on a long-odds bet; winning hypes the crowd and lets him breeze through the next few floors.)
- **Q2.** Kenny's "every hit is a jackpot after a kill". Default: for 3 seconds after a kill, every hit is a guaranteed critical "jackpot" hit with a slot-style flourish.
- **Q3.** Slick's "buffed for first 10% of round". **Answered 2026-12-17:** Slick's ability is Focus; see section 9, item 2. (Whether Focus replaces the D15 wording or adds to it is still to be confirmed.)
- **Q4.** Jimmy's "boosts perma stack". **Answered 2026-12-17:** infinite stacking buffs from kills, with a withdrawal debuff if he goes too long without one; see section 9, item 3.
- **Q5.** "Save up for jackpots or something". Default: a jackpot meter on screen that fills with each kill and pays a burst of chips and a loot roll when full.
- **Q6.** Ammo and durability are implied by the cashier (D20). Default: guns use ammo with reloads, and equipment loses durability with use.
- **Q7.** What I meant by "Coke x BJ dealer vines" for the Speed Dealer. Default reading: cocaine-fueled blackjack dealer vibes.
- **Q8.** Camera. Default: top-down with a height axis, as in section 1.

---

## 6. Finish line for Milestone 1

You are done with Milestone 1 when all of this is true:

1. `npm install` then `npm run dev` starts the game locally with no errors.
2. All eleven Milestone 1 items work in a real playthrough.
3. Everything is committed and pushed to `main`, the GitHub Actions run is green, and the game loads at `https://bphaena.github.io/loot-loot-spinn/`.
4. `CLAUDE.md`, `docs/CHECKLIST.md` and `docs/DECISIONS.md` exist and are current.

Then tell me, in this order: the exact command to run it on my PC, the local address to open, the Pages link, the controls, and a short list of what is rough or missing. Then ask me Open question Q1.

---

## 7. Changes I made after first playing it (2026-12-16)

These are my decisions after playing Milestone 1. **They override everything above, including the appendix.**

1. **Rarity:** the "White" tier is renamed **Heavenly** and sits above Gold, with a soft glow. Order: Grey, Blue, Orange, Red, Gold, Heavenly, Prismatic, Dark Matter, Chippy.
2. **No infinite spawns.** Every floor has a finite set of enemies and a finite amount of loot.
3. **Way bigger floors.**
4. **Ten floors in total**, with a safe floor on 5 and the **Ballers Club** on top. The Ballers Club is the end-game hub for now: roll gear for fun, and it has a blackjack game (built here first to get it coded and tested before it becomes a real mechanic).
5. **Boss rooms** are a spot you find on the regular floors, and you must clear the boss room to advance. (This replaces the separate boss floor.) For now: the Groom and his party on floors 1-3 and 6-8, the Pit Boss on floors 4 and 9.
6. **Button prompts:** I like them as they are. No extra hints or controls list needed.
7. **Q1 answered:** see section 5.

---

## 8. Changes I made after playing the ten-floor version (2026-12-17)

I beat it in about 15 minutes and it was trivially easy. **These override everything above, including the appendix.**

1. Make it much harder.
2. Add pausing.
3. The guns all played the same: make them play differently.
4. Two weapon slots, and a way to view their current stats and traits.
5. Make the slot machine more involved: let me lock slots or stats for a fee per spin (each lock makes it cost 1.5x per spin).
6. A dash on Shift: a single quick dash on a short cooldown.
7. Enemies more interesting and dynamic, with some high-quality bullet hell at times.
8. Boss rooms bigger, more interesting and harder, with more interesting mechanics, and bring in the other boss types.
9. A parry mechanic. **It replaces the jump** (I never used jump). This removes jumping, fall damage and the teammate jump boost (D18) from the design.

---

## 9. New ideas and decisions after playing v5 (2026-12-17)

The game is fun now; I have nearly beaten the last boss a few times. **These override everything above, including the appendix.** The build order for them is in `docs/ROADMAP.md`.

1. **Endless mode.** At floor 10 you can keep going. It repeats with everything at a higher level, so there is an endless mode after you win.
2. **Slick's ability is "Focus"** (this answers Q3). He catches projectiles. For 4 seconds he has a parry-like ring that absorbs all bullets into his "count". Then he can hold down a button to either charge up an AOE burst that releases the stored ones, or do some healing. Half charge uses half the count and does half the damage or healing the full count would have done.
3. **Jimmy** (this answers Q4). He can stack buffs from kills infinitely, but if he goes too long without a kill he gets a massive withdrawal debuff. Menus and boss fights stop or slow the countdown. He is meant to be a very snowbally character: big risks and big rewards. He has to move fast and cannot spend too long on a cleared floor or in a safe room.
4. **Map design.** Big open casino floors like now, with doors on the walls that open into other areas: game-themed rooms, boss rooms, and eventually puzzle rooms. As you climb, each floor starts with the open casino floor, roaming enemies, the bathrooms, and some loot around the map.
5. **Loot system: weapons made of parts.** Each weapon is a collection of 3 to 5 parts and up to 2 attachments, similar to Borderlands-style loot. Each part can be locked or rolled, or you can roll the whole weapon, with a bonus for not locking anything. Parts come with stats, and the rarity of a part determines how many trait slots it provides and what kind of stats it gives. Some rare parts or attachments should be able to change the character of the weapon. Maybe also "ammo types" as something that can be swapped, or cycling between special and standard ammo.
6. **Swapping parts.** Eventually: find parts and swap them out at the cashier (or something like it) for a fee.
7. **Plinko.** You drop parts of the gun like plinko balls. Where a part lands determines whether it gets an upgrade or a downgrade, and a risk slider determines by how much.
   - Follow-up (same day): Focus **replaces** Slick's original description (D15). It should be a slightly better parry, but if you miss the cooldown should be a lot worse. The more times you use it on a floor, the shorter it lasts, and if you use it too much it spawns in 3 security guard mobs that chase you down.
   - Follow-up (same day): Jimmy's stat is called his **"buzz"**. The cap is per floor, based on how many enemies there are, so he can never be too overpowered for the floor he is on.
   - Follow-up: every hit Jimmy takes also reduces his buzz.
8. **Releases.** A main game link that only changes when I say to release, a beta link for testing the newest changes, and old versions kept playable.
9. Mirrors in Big Pharma's room were tried (v4) and removed (v5).

---

## 10. The Crazy-OneShot build, in my words (2026-12-30)

Built on its own branch. **These override everything above.** "Build out this game to be 5-10x its current size in ONE prompt":

1. Make the game have an endless mode like Balatro.
2. Make slot machines the focus. In gambling games never forget gambling is the activity, and the payout just has to be rewarding enough.
3. A story. Why are you fighting through a casino? REVENGE! You get kicked out and thrown into a trash pile in an alleyway, where you find the starting weapon, a grey pistol. Then you press start and head back in to climb the floors and kill the boss "Big Casino" or something.
4. Bosses and enemies need to be unique and interesting to fight, with more than just "avoid damage, spam attacks".
5. Guns should be cool and interesting, with a parts/loot system that makes spinning worth it and REALLY satisfying when you get what you were looking for.
6. SICK slot machines that are almost fun enough to be their own game. Whole-screen graphics, sick animation, cool themes. Different machines take different wagers and have WILDLY different payouts; some could even summon a super boss if you are unlucky enough.
7. Slots are REQUIRED to progress, not in a "spin until you get a key" way but in an "I really hope I find a slot machine soon, this is getting tough but I have a lot of money" way.
8. Funny themed rooms: a drag show floor, a gift shop floor, a spa floor, a rollercoaster with an on-rails shooting mini game for exclusive loot, and so on.
9. A perfect run takes about 20-30 minutes. A first try also takes 20-30 minutes, then you die and start over with what you learned. A "slow crawl" should beat the game in 90 minutes.
10. RNG should determine HOW you play, not how WELL you play.

Also: mechanics clearly explained; the first few floors can be a sort of tutorial; nothing that slows you down on a repeat run; not too hand-holdy, but no wiki needed.

---

## 11. My notes after playing Crazy-OneShot (2026-12-30)

**These override everything above.**

1. It is kind of easy on the early floors.
2. Multiple bosses have that spinning spiral bullet pattern. It is pretty lame.
3. The machines are not ones you want to just spin and spin and spin. (I do not know how to fix that.)
4. The art is a little weak.
5. The maps and rooms are WAY too small. We need about 1.5 to 2 times the space.
6. The "challenge" rooms were laughably easy and simple, and most bosses were too.

---

## Appendix — my original idea, word for word

> A game like risk of rain but with slot machines and plinko instead of barrels and you kill enemies to save up for jackpots or something and you're climbing a dungeon. I envision the floors and different sin industries like casinos, bars, strip clubs, meth labs, etc etc. Nothing too crazy to start though, just casino floors, a boss room/floor, a rest room/floor (plus bathrooms on main floors that are safe rooms, up to two of them, walking in one side and out the other pulls a pac man and puts you on the other side of the map. Special mobs called "security" are always outside a bathroom.
>
> Fight enemies spin for prizes (loot/power us) and chips or play other games in safe rooms while engaging in game themed fights on the floors (with maybe buffs to the next time you play that game if you clear the floor a certain way, like shooting only 21 times on a black jack floor type of thing)
>
> Enemies are just people you'd find in a casino with different levels and random spawns. different types act different and do different things. Some ideas - Old person, drunk, bachlor and bachlorette parties (with bride and groom mini bosses), What ever you call those costumed people that walk around freemont st, etc
>
> Kenny
> Class: Gambler (Every hit is a jackpot after a kill)
>
> Slick
> Class: Counter (Enemies killed per floor give buffs, buffed for first 10% of round so better kill fast!)
>
> Jimmy
> Class: Adict (Boosts perma stack)
>
> After a kill you get a lil heath and a speed/fire rate boost
> Running at a team mate and timing your jumps right they can boost you super high into the air and you have 50% fall dmg reduction)
> you get better loot by throwing items and chips (money/gold) into machines.
> you can change chips for health, ammo, durability repairs, etc
> Chips can be used as a weapon with higher values doing more dmg (diff color chips) to pay you just hold your payment in hand, over paying with items gives change but betting with them is all or nothing.
> Between floors with gambling and mini games? Maybe that's where we put the cashiers? Make it the MP hub where you can gamble with anyone on any floor, the #1 in the game can put all his gear on the line to beat
> You start with 500 chips and a grey pistol. Look goes Grey, Blue, Orange, Red, White, Gold, Prismatic (turqoise glowy), Dark matte (Black Glowy), Chippy (green/White glowy, same as dark matter but worth 10x chips, very rare and I just think it's fun, skin should look like it's made of chips)
> Put equipment direct into slots and it shows up on the screen with the weapons trait slots and stats showing up as reels and lines that spin, sometimes you get a feature which is really good and adds slots to the equipment + increases stats and some rarrity
>
> Name LOOT LOOT SPINN
>
> Boss ideas
>
> * Big Pharma - Natural bane of the addict but yeilds him extra loot (debuffer and spell caster that has second phase where it becomes a giant pharmacist that shoots laserbeams out of it's eyes)
> * Speed dealer (Super fast, bane of the gambler, yeilds him extra loot - Coke x BJ dealer vines, the longer you're in his room the more chips you lose)
> * Pit boss (Bane of counter, can do a smash style counter to wind up or charge attacks, he drops no chips)
>
> What do you think? Can we one shot this? and if so what kind of art style we thinking? enter gunegon or RoR2 or FPS? I can't code so you're going to have to make 99% of this incl assets (maybe we can buy some?)
