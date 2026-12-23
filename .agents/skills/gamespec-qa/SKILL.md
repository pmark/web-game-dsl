---
name: gamespec-qa
description: Use when changing or verifying the headless GameSpec runtime (src/gamespec) or its browser demos in Web Game DSL, including checks, lint scope and taking demo screenshots from a sandboxed agent.
---

# GameSpec QA

## Checks that work

- Tests: `npm test -- --runInBand src/__tests__/gamespec`, then `npm test -- --runInBand` for the full suite.
- Strict types (the repo-wide build is broken, see below):
  `npx tsc --noEmit --strict --skipLibCheck --target es2022 --lib es2023,dom --module esnext --moduleResolution node --types jest,node src/gamespec/*.ts src/__tests__/gamespec*.ts demos/kitchen-sink/main.ts`
- Lint with Biome, and **name the paths**: `npx biome check src/gamespec src/__tests__/gamespec*.ts demos`.
  Never run `biome check --apply src`. It reformats dozens of legacy files. If that happens, restore them with `git checkout -- <file>` and leave your own files alone.
- `npm run lint` (ESLint) has no config in this repo and always fails. Report it as baseline.
- `npm run build:npm -- --outDir node_modules/.cache/gamespec-build` prints six legacy errors in `src/core/audio.ts` and `src/core/state.ts`. Report the count unchanged, and keep browser code outside `src/` (for example `demos/`) so it adds none.
- Frame rate: `npm run check:fps` plays every demo and the scaffold in Chrome and fails under 50 moving frames per second. Run it after any change to a page or renderer, and report the numbers. Run it outside a sandbox that blocks ports or Chrome.

## Writing trace tests

- Use `traceTicks` and `describeChanges` from `src/gamespec/trace.ts`, and assert the lines verbatim.
- An entity born and removed within the same tick never appears in a snapshot or trace. Spawn it a tick earlier if you need to see it.
- Compute expected positions from pre-move positions: every entity moves from where everyone was at the start of the tick.

## Screenshots of a demo from a sandboxed agent

`vite` dev cannot bind a port in the sandbox (`listen EPERM`), and sandboxed Chrome aborts on Mach ports. What works:

1. `npx vite build demos/kitchen-sink --base ./ --outDir "$TMPDIR/ks" --emptyOutDir`
2. Run Playwright's headless shell **outside the sandbox**, using an absolute `/tmp/claude-<uid>/…` path. The unsandboxed `$TMPDIR` is a different directory.
   `~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell --disable-gpu --allow-file-access-from-files --user-data-dir=/tmp/claude-<uid>/hs-prof --window-size=1000,440 --virtual-time-budget=9200 --screenshot=<out.png> "file:///tmp/claude-<uid>/ks/index.html?autoplay"`
3. `--virtual-time-budget` advances the demo's `requestAnimationFrame` clock: 12 ticks per second, so 9200 ms is about tick 110. `?autoplay` replays `kitchenSinkPlayPath`, so screenshots line up with the asserted trace.

Autoplay screenshots do not exercise mouse or touch steering. Say so when reporting.
