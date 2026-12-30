---
name: gamespec-qa
description: Use when changing or verifying the headless GameSpec runtime (src/gamespec) or its browser demos in Web Game DSL, including checks, lint scope and taking demo screenshots from a sandboxed agent.
---

# GameSpec QA

## Checks that work

- Tests: `npm test -- --runInBand src/__tests__/gamespec`, then `npm test -- --runInBand` for the full suite.
- Strict types (the package build leaves out tests and demos):
  `npx tsc --noEmit --strict --skipLibCheck --esModuleInterop --target es2022 --lib es2023,dom,dom.iterable --module esnext --moduleResolution node --types jest,node src/gamespec/*.ts src/__tests__/gamespec*.ts demos/kitchen-sink/*.ts demos/tinderbox/*.ts`
- When `spec.ts` gains an option, `demos/kitchen-sink/kitchen-sink.test.ts` fails until the Kitchen Sink game uses it. Add the option to `game.ts` and a line to `features.ts`; don't loosen the test.
- Lint with Biome, and **name the paths**: `npx biome check src/gamespec src/__tests__/gamespec*.ts demos`.
  Never run `biome check --apply src`. It reformats dozens of legacy files. If that happens, restore them with `git checkout -- <file>` and leave your own files alone.
- `npm run lint` (ESLint) has no config in this repo and always fails. Report it as baseline.
- `npm run build:npm -- --outDir node_modules/.cache/gamespec-build` must exit 0. CI runs the same build, so any error is new. Keep browser code outside `src/` (for example `demos/`).
- Reference: after changing anything exported from `src/gamespec`, describe it in its comment and run `npm run docs:reference`. [Add an option to the engine](../../../docs/gamespec-authoring.md#add-an-option-to-the-engine) lists every step.
- Frame rate: `npm run check:fps` plays every demo and the scaffold in Chrome and fails under 50 moving frames per second. Run it after any change to a page or renderer, and report the numbers. Run it outside a sandbox that blocks ports or Chrome. If it stops with "only reaches N fps on a blank page", the machine's browser can't judge; push and report the per-game lines from CI's `frame-rate` job log (`gh run view <run> --log | grep "frames per second"`).
- One game `SLOW` in one CI run: check whether the runner was slow before changing code. A push and a pull_request run measure the same commit, so compare that game's line in both, and on main's latest run. Also check `scaffold`, which is measured first: anything below 60 fps with a 17 ms longest pause means the runner itself was slow. If both point that way, re-run the job or push the next real commit; never lower the floor. Fps profiles on a busy Mac are too noisy to compare two variants.
- A WebGL game slow only on CI: the runner has no graphics chip, so Chrome draws WebGL in SwiftShader. Reproduce locally (outside the sandbox) with Playwright `chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu'] })`. Fps on a busy Mac is too noisy to compare variants, so use a trace instead: `browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'gpu', 'cc', 'toplevel'] })`, then sum `CrGpuMain | CommandBufferService:PutChanged` per `ProxyMain::BeginMainFrame`. To time one pass, call `gl.readPixels` of one pixel after it; `gl.finish()` returns without waiting. SwiftShader runs each copy of an instanced draw (`drawArraysInstanced`) on its own, about 15 µs a copy. There, send each corner as a plain vertex and make one `drawElements` call instead (see [Undertow's paint.ts](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/undertow/paint.ts)).
- In the sandbox, `npm ci` may fail on `~/.npm` permissions; use `npm ci --cache $TMPDIR/npm-cache`. `gh` may fail TLS (`OSStatus -26276`); run it outside the sandbox.

## Writing trace tests

- Use `traceTicks` and `describeChanges` from `src/gamespec/trace.ts`, and assert the lines verbatim.
- An entity born and removed within the same tick never appears in a snapshot or trace. Spawn it a tick earlier if you need to see it.
- Compute expected positions from pre-move positions: every entity moves from where everyone was at the start of the tick.

## Screenshots of a demo from a sandboxed agent

`vite` dev cannot bind a port in the sandbox (`listen EPERM`), and sandboxed Chrome aborts on Mach ports. What works:

1. `node demos/kitchen-sink/build.mjs "$TMPDIR/ks"` (the directory must not exist yet)
2. Run Playwright's headless shell **outside the sandbox**, using an absolute `/tmp/claude-<uid>/…` path. The unsandboxed `$TMPDIR` is a different directory.
   `~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell --disable-gpu --allow-file-access-from-files --user-data-dir=/tmp/claude-<uid>/hs-prof --window-size=1000,440 --virtual-time-budget=9200 --screenshot=<out.png> "file:///tmp/claude-<uid>/ks/index.html?autoplay"`
3. `--virtual-time-budget` advances the demo's `requestAnimationFrame` clock: 12 ticks per second, so 9200 ms is about tick 110. `?autoplay` starts the same bot run that the tests play, so a tick always shows the same scene.

Autoplay screenshots do not exercise mouse or touch steering. Say so when reporting.

## Playing a Lab game with touch

The Lab drafts in pmark/arcadia-lab are read-only from this workspace; check them in place.
`node scripts/lab-parity.mjs <lab checkout>` replays `src/__tests__/lab-parity` on the Lab's pinned runtime;
`node scripts/lab-touch.mjs <lab checkout>` plays the pages at 390×844 with touch (outside the sandbox).

- Install Playwright's clock and **pause** it (`page.clock.install()`, then `page.clock.pauseAt(...)`), then advance with `runFor`. Without the pause the game clock keeps running while CDP calls are in flight.
- Even then, browser frames don't land on the same ticks as a headless replay. A recorded trace replayed open-loop drifts by a tick or two, and a game with fleeing targets loses. Steer closed-loop instead: read positions from canvas pixels and touch there.
- The sandbox refuses this machine's own Tailnet address, and an unsandboxed request to the Operator app is refused as unauthorized access. Leave the live Tailnet check to the operator.
