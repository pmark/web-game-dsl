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

- `src/index.ts`, the npm package's entry point, re-exports `index.ts` from here.
  The root `index.html` loads the same entry.
- `phaser` and `bitecs` in `package.json` are needed only by this folder.
- Its tests are in `src/__tests__/deprecated/`. Jest runs `mock.test.ts`. It
  skips `jsx-runtime.test.tsx`, because it collects only `.ts` files. That test
  already failed before the move.

`npm run build:npm` still type-checks this folder. Before deleting it, give the
package a new entry point and drop those two dependencies.
