# LOOT LOOT SPINN

Browser game (desktop, keyboard + mouse): a Risk-of-Rain-style dungeon climb through "sin industry" floors where slot machines and plinko replace chests. TypeScript + Phaser 4 + Vite.

**Read `GAME_BRIEF.md` first — it is the owner's complete design and the source of truth** (its appendix wins over everything else). The owner cannot code: never ask them to edit files; give exact step-by-step instructions; ask one question at a time.

## Where things stand
- **Sections 7 and 8 of the brief list the owner's changes after playing; they override the rest of the brief.** (Section 8 removed jumping: Space is parry, Shift is dash.)
- One dial for overall difficulty: `DIFFICULTY` in `src/data/balance.ts`.
- `docs/CHECKLIST.md` — every design item (D1…D30) and milestone item with its status. Update it whenever something is finished.
- `docs/HOW_IT_WORKS.md` — plain-language write-up of every mechanic and number plus the architecture. Keep it current when rules or numbers change.
- `docs/DECISIONS.md` — every default / judgment call, one line each. Add to it whenever you decide something the brief didn't.
- Milestones are in section 4 of the brief. Do not start one until the previous is playable, pushed and live.

## Commands
- `npm install` — once
- `npm run dev` — play locally at http://localhost:5173/
- `npm test` — rule tests (vitest, `tests/sim.test.ts`)
- `npm run build` — type-check + production build into `dist/`
- `npm run check:browser` — after a build: plays every floor in headless Edge/Chrome, fails on any console error, saves screenshots to `scripts/shots/` (look at them)

Always run test + build + check:browser before saying something works.

## Layout
- `src/data/` — ALL balance numbers and content tables (rarities, weapons/traits, enemies, floors/themes, classes, prices). No numbers scattered in code.
- `src/sim/` — pure game rules, no Phaser/DOM. `createWorld()` + `step(world, inputsByPlayerId)`. `world.players` is an array: never assume one player. Rules talk to the screen only through `world.events`. This must stay server-runnable for co-op (Milestone 6).
- `src/assets/manifest.ts` — the single asset manifest (images + sounds). Everything is generated in code today (`draw.ts`, synth notes); swap an entry to `{ kind: 'file', url }` to use bought art without touching game code.
- `src/game/` — Phaser scenes (Title, Game, End), HUD and menus. Draws the sim; holds no rules.

## Git / deploy
- Frozen versions: `versions.json` lists them (id + commit); the workflow publishes each at `/loot-loot-spinn/<id>/` and a list at `/versions/`. Freeze a new one only when the owner asks: add an entry pointing at the commit.
- Repo: https://github.com/bphaena/loot-loot-spinn, branch `main`. Small working commits, plain-English messages, push after each. Never force-push. Never commit secrets.
- `.github/workflows/pages.yml` tests, builds and publishes to https://bphaena.github.io/loot-loot-spinn/ on every push to `main` (Vite `base` is `/loot-loot-spinn/` for builds).
