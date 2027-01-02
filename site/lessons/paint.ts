/** Draws the stage of a lesson from the table of pictures that its game has. */
import type { GameDefinition } from '../../scaffold/definition';
import { type BurstTable, createBursts } from '../../src/gamespec/bursts';
import type { GameSpec } from '../../src/gamespec/spec';
import {
    type SpriteTable,
    createSprites,
    drawAim,
} from '../../src/gamespec/sprites';
import type { Painter } from './lesson';

/** What `getContext` gives, on every browser that can play a game. */
export function contextOf(canvas: HTMLCanvasElement) {
    const g = canvas.getContext('2d');
    if (!g) throw new Error('No 2D canvas context');
    return g;
}

/** The pictures of what is there so far. A table may not have others. */
function tableFor(spec: GameSpec, table: SpriteTable): SpriteTable {
    const kinds = new Set(spec.kinds.map(({ id }) => id));
    const statuses = new Set(spec.statuses?.map(({ id }) => id));
    const only = <Look>(
        looks: Readonly<Record<string, Look>>,
        there: ReadonlySet<string>,
    ) =>
        Object.fromEntries(
            Object.entries(looks).filter(([name]) => there.has(name)),
        );
    return {
        pictures: table.pictures,
        kinds: only(table.kinds, kinds),
        statuses: only(table.statuses ?? {}, statuses),
    };
}

/** For a game whose pictures are data. */
export const drawsGame =
    (game: GameDefinition) =>
    (
        canvas: HTMLCanvasElement,
        floor: HTMLCanvasElement,
        _step: number,
        wake: () => void,
    ): Painter => {
        const { sprites: table, scene, bursts: effects } = game;
        if (!table) throw new Error(`${game.title} has no pictures`);
        const g = contextOf(canvas);
        let sprites: ReturnType<typeof createSprites> | undefined;
        let bursts: ReturnType<typeof createBursts> | undefined;
        let unit = 0;
        let spec: GameSpec;
        const paint = () => {
            if (!unit) return;
            floor.width = canvas.width;
            floor.height = canvas.height;
            const under = contextOf(floor);
            under.fillStyle = game.floor ?? '#1c1830';
            under.fillRect(0, 0, floor.width, floor.height);
            const right = game.view?.width ?? spec.arena.width;
            scene?.(under, unit, spec, { left: 0, right });
        };
        return {
            load(next) {
                spec = next;
                sprites = createSprites(spec, tableFor(spec, table), wake);
                if (unit) sprites.resize(unit);
                bursts =
                    effects && createBursts(spec, effectsFor(spec, effects));
                paint();
            },
            resize(size) {
                unit = size;
                sprites?.resize(size);
                paint();
            },
            draw(frame) {
                g.clearRect(0, 0, canvas.width, canvas.height);
                sprites?.draw(g, frame);
                drawAim(g, frame);
                return bursts?.draw(g, frame);
            },
            ticked(before, after) {
                sprites?.ticked(before, after);
                bursts?.ticked(before, after);
                if (game.fades) {
                    const { counter, from } = game.fades;
                    const left = (after.counters[counter] ?? from) / from;
                    floor.style.opacity = `${Math.max(0, Math.min(1, left))}`;
                }
            },
        };
    };

/** The bursts that make sense so far. */
function effectsFor(spec: GameSpec, { bursts, cues }: BurstTable): BurstTable {
    const names = new Set([
        ...Object.keys(spec.counters),
        ...(spec.states ?? []),
        ...[...spec.kinds, ...(spec.statuses ?? [])].flatMap(
            ({ id, tags = [] }) => [id, ...tags],
        ),
    ]);
    const known = Object.fromEntries(
        Object.entries(bursts).filter(([, { says = '' }]) =>
            [...says.matchAll(/\{(\w+)\}/g)].every(([, name]) =>
                names.has(name),
            ),
        ),
    );
    return {
        bursts: known,
        cues: cues.filter(
            (cue) =>
                cue.burst in known &&
                ['who', 'at', 'counter', 'state', 'status'].every((key) => {
                    const name = (cue as Record<string, unknown>)[key];
                    return typeof name !== 'string' || names.has(name);
                }),
        ),
    };
}
