# LOOT LOOT SPINN

Browser game (desktop, keyboard + mouse): a Risk-of-Rain-style dungeon climb through "sin industry" floors where slot machines and plinko replace chests. TypeScript + Phaser 4 + Vite.

**Read `GAME_BRIEF.md` first — it is the owner's complete design and the source of truth** (its appendix wins over everything else). The owner cannot code: never ask them to edit files; give exact step-by-step instructions; ask one question at a time.

## Where things stand
- **The base is the "thrown out on the street" build** (was branch `Crazy-OneShot`; sections 10 and 11 of the brief, which override the rest). The owner named it their favourite on 2027-01-01 and called everything after it worse. A neon art pass, a bright art pass and maze maps were built on top of the older v6 by mistake, rejected, and taken out. **Do not bring them back, and do not restyle the game: make small changes to this build and let the owner judge each.** New here: `src/data/{machines,charms,weapons,rooms,rules,coaster,story}.ts`, `src/sim/{machines,bosses,foes,coaster,rooms,path}.ts`, `src/game/{machineView,machineArt,alley,dialog,floorPaint,lighting}.ts`, `src/assets/finish.ts` (turns small pixel art into finer art). The three mini games you play by hand (DUMPSTER DIVE, THE GETAWAY, RAT RACE) are in `src/sim/liveGames.ts` and `src/game/liveGamesView.ts`, odds in `src/data/machines.ts`. Difficulty dials: `BOSS_TUNE` and `GUEST_TUNE` next to `DIFFICULTY`. Balance is measured with the bot in `tests/bot.ts`.
- **Sections 7 and 8 of the brief list the owner's changes after playing; they override the rest of the brief.** (Section 8 removed jumping: Space is parry, Shift is dash.)
- One dial for overall difficulty: `DIFFICULTY` in `src/data/balance.ts`. Class numbers: `KENNY`, `SLICK`, `JIMMY`; endless mode: `ENDLESS` (same file). Floors past 10 come from `floorAt()` in `src/data/floors.ts`.
- `docs/ROADMAP.md` — what gets built next and in what order, every waiting idea, and the open questions for each. Sections 7, 8 and 9 of the brief are the owner's changes and override the rest. Do not start an update until the owner gives the go-ahead.
- `docs/CHECKLIST.md` — every design item (D1…D30) and milestone item with its status. Update it whenever something is finished.
- `docs/HOW_IT_WORKS.md` — plain-language write-up of every mechanic and number plus the architecture. Keep it current when rules or numbers change.
- `docs/DECISIONS.md` — every default / judgment call, one line each. Add to it whenever you decide something the brief didn't.
- Milestones are in section 4 of the brief. Do not start one until the previous is playable, pushed and live.

## Commands
- `npm install` — once
- `npm run dev` — play locally at http://localhost:5173/
- `npm test` — rule tests (vitest, `tests/`; includes three whole runs played by a bot)
- `npm run build` — type-check + production build into `dist/`
- `npm run build:page` — the whole game as one file, `site/page/index.html`, for a private playable page (no feedback button: such pages cannot reach the form)
- `npm run check:browser` — after a build: plays the menus, every machine, floor, boss, the ride and both endings in headless Edge/Chrome/Chromium, fails on any console error, saves screenshots to `scripts/shots/` (look at them)

Always run test + build + check:browser before saying something works.

## Layout
- `src/data/` — ALL balance numbers and content tables (rarities, weapons/traits, enemies, floors/themes, classes, prices). No numbers scattered in code.
- `src/sim/` — pure game rules, no Phaser/DOM. `createWorld()` + `step(world, inputsByPlayerId)`. `world.players` is an array: never assume one player. Rules talk to the screen only through `world.events`. This must stay server-runnable for co-op (Milestone 6).
- `src/assets/manifest.ts` — the single asset manifest (images + sounds). Everything is generated in code today (`draw.ts`, synth notes); swap an entry to `{ kind: 'file', url }` to use bought art without touching game code.
- `src/game/` — Phaser scenes (Title, Game, End), HUD and menus. Draws the sim; holds no rules.

## Git / deploy
- **Main game vs beta.** Pushing to `main` updates only the BETA link (`/loot-loot-spinn/beta/`). The MAIN GAME link (`/loot-loot-spinn/`, what the owner's friends play) serves the version named by `"main"` in `versions.json` and changes **only when the owner says to release** (they say "release it" or "push to main"; both mean this, not a git push). To release: add the next `vN` entry at the top of `versions.json` pointing at the commit to release and set `"main"` to it. Every listed version stays live at `/loot-loot-spinn/<id>/`; `/versions/` lists them. After a push, tell the owner to test on the beta link. Check any of them with `node scripts/live-check.mjs [beta|v2|...]`.
- **Where things stand right now:** main game is v6; beta is the "thrown out on the street" build, which waits for the owner to say release. Ask before starting anything from `docs/ROADMAP.md`.
- Checking a publish: the GitHub API allows only 60 unauthenticated requests an hour, so do not poll it in a loop. Wait for the "built ... UTC" time on `/loot-loot-spinn/versions/` to change instead, then run the live check.
- The game is drawn at double resolution (`RES` in `src/game/main.ts`); every scene calls `fitCamera` so code still works in 1280 x 720, and mouse positions for the HUD are divided by `RES`.
- Repo: https://github.com/bphaena/loot-loot-spinn, branch `main`. Small working commits, plain-English messages, push after each. Never force-push. Never commit secrets.
- `.github/workflows/pages.yml` runs the tests, then `npm run build:site` (`scripts/build-site.mjs`) assembles `site/` (main game, beta, old versions) and publishes it on every push to `main`.
