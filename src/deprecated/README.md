# Deprecated: the 2024 JSX, Phaser and bitECS code

Don't build on this folder. The current engine is [GameSpec](../gamespec/README.md)
in `src/gamespec/`, and games start from the
[authoring guide](../../docs/gamespec-authoring.md).

This is the project's first design from 2024: games written as JSX elements,
drawn by Phaser, with an experiment in bitECS. GameSpec, the demos and the
scaffold use none of it. It was moved here on 2026-12-24 and kept for reference,
unchanged apart from the paths the move needed.

| Path | What it is |
| --- | --- |
| `core/`, `elements/`, `custom-elements.d.ts` | The JSX runtime, its elements and their types |
| `engines/`, `index.ts` | The Phaser adapter and the sample scene that starts it |
| `components/`, `core/ECSComponentRegistry.ts`, `ecs-demo.ts` | The bitECS experiment |
| `templates/`, `examples/` | Sample games. `gesture-racer.tsx` is a sketch that never compiled |
| `module.ts` | Starter-project sample code |

What still depends on it:

- `src/index.ts` re-exports `index.ts` from here, for the root `index.html`. The npm
  package leaves both out. Its entry point is `scaffold/index.ts`.
- `phaser` and `bitecs` in `package.json` are needed only by this folder.
- Its tests are in `src/__tests__/deprecated/`. Jest runs `mock.test.ts`. It
  skips `jsx-runtime.test.tsx`, because it collects only `.ts` files. That test
  already failed before the move.

`npm run build:npm` still type-checks this folder. Before deleting it, drop
those two dependencies.
