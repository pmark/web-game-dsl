import { sprites as chainSprites } from '../../demos/chain-reaction/art';
import { chainReactionExample } from '../gamespec/examples';
import type { GameSnapshot } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';
import {
    type SpriteTable,
    checkSprites,
    createSprites,
} from '../gamespec/sprites';

const spec: GameSpec = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: {},
    statuses: [{ id: 'burning' }],
    kinds: [
        { id: 'slime', radius: 1, health: 3 },
        { id: 'floor', radius: 2 },
        { id: 'tally', radius: 1 },
    ],
    spawns: [],
    contacts: [],
    outcomes: [],
};
const table: SpriteTable = {
    pictures: {
        slime: { pixels: ['g.', 'gg'], colors: { g: 'green' } },
        blink: { pixels: ['gg', 'gg'], colors: { g: 'lime' } },
        floor: { circle: 'gray' },
        flame: { circle: 'red' },
    },
    kinds: {
        floor: 'floor',
        slime: { pictures: ['slime', 'blink'], every: 2, faces: 'right' },
        tally: null,
    },
    statuses: { burning: 'flame' },
};

type Fake = { width: number; height: number; log: string[] };

/** Canvases that remember what was drawn on them. */
function browser() {
    const made: Fake[] = [];
    const context = (log: string[]) => {
        const g = {
            fillStyle: '',
            beginPath() {},
            arc: () => log.push(`disc ${g.fillStyle}`),
            fill() {},
            fillRect: (x: number, y: number) =>
                log.push(`${g.fillStyle} ${x},${y}`),
            translate() {},
            scale: (x: number) => log.push(`scale ${x}`),
            drawImage(image: Fake, ...where: number[]) {
                log.push(
                    ...image.log,
                    ...(log === screen ? [`at ${where}`] : []),
                );
            },
        };
        return g as unknown as CanvasRenderingContext2D;
    };
    const screen: string[] = [];
    Object.assign(globalThis, {
        document: {
            createElement() {
                const canvas = { width: 0, height: 0, log: [] as string[] };
                made.push(canvas);
                return { ...canvas, getContext: () => context(canvas.log) };
            },
        },
    });
    return { made, screen, g: context(screen) };
}

const entity = (id: number, kind: string, x = 5) => ({
    id,
    kind,
    radius: kind === 'floor' ? 2 : 1,
    at: { x, y: 5 },
});
const snapshot = (
    tick: number,
    ...entities: GameSnapshot['entities']
): GameSnapshot => ({ tick, status: 'running', counters: {}, entities });
const frame = (tick: number, entities: GameSnapshot['entities']) => ({
    tick,
    entities,
    unit: 10,
    seconds: 0,
});

test('kinds are drawn in the order of the table, and null hides one', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, table);
    sprites.resize(10);
    sprites.draw(
        g,
        frame(0, [entity(1, 'slime'), entity(2, 'tally'), entity(3, 'floor')]),
    );
    expect(screen).toEqual([
        'disc gray',
        'at 30,30,40,40',
        'green 0,0',
        'green 0,1',
        'green 1,1',
        'at 40,40,20,20',
    ]);
});

test('a finished picture is reused until the size changes', () => {
    const { made, g } = browser();
    const sprites = createSprites(spec, table);
    sprites.resize(10);
    sprites.draw(g, frame(0, [entity(1, 'floor'), entity(2, 'floor')]));
    sprites.draw(g, frame(1, [entity(1, 'floor')]));
    expect(made).toHaveLength(1);
    sprites.resize(20);
    sprites.draw(g, frame(2, [entity(1, 'floor')]));
    expect(made).toHaveLength(2);
});

test('an animation takes turns, and a status is drawn on top', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, table);
    sprites.resize(10);
    sprites.draw(
        g,
        frame(2.5, [{ ...entity(1, 'slime'), statuses: ['burning'] }]),
    );
    expect(screen[0]).toBe('lime 0,0');
    expect(screen).toContain('disc red');
});

test('a creature turns the way it moves, and stays turned when it stops', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, table);
    sprites.resize(10);
    const flipped = (tick: number, x: number) => {
        screen.length = 0;
        sprites.draw(g, frame(tick, [entity(1, 'slime', x)]));
        return screen.includes('scale -1');
    };
    expect(flipped(0, 5)).toBe(false);
    const steps = [5, 4, 4, 6];
    const seen = steps.slice(1).map((x, i) => {
        sprites.ticked(
            snapshot(i, entity(1, 'slime', steps[i])),
            snapshot(i + 1, entity(1, 'slime', x)),
        );
        return flipped(0, x);
    });
    expect(seen).toEqual([true, true, false]);
});

test('a hurt entity flinches, then recovers, and a new run forgets it', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, table);
    sprites.resize(10);
    const whole = { ...entity(1, 'slime'), health: 3 };
    const wounded = { ...whole, health: 2 };
    const drawn = (tick: number) => {
        screen.length = 0;
        sprites.draw(g, frame(tick, [wounded]));
        return screen[screen.length - 1];
    };
    sprites.ticked(snapshot(4, whole), snapshot(5, wounded));
    expect(drawn(5)).toBe('at 38,42,24,16');
    expect(drawn(7)).toBe('at 40,40,20,20');
    sprites.ticked(snapshot(0, wounded), snapshot(1, wounded));
    expect(drawn(5)).toBe('at 40,40,20,20');
});

test.each<[string, Partial<SpriteTable>]>([
    ['kinds.slime', { kinds: { floor: 'floor', tally: null } }],
    ['kinds.goblin', { kinds: { ...table.kinds, goblin: 'slime' } }],
    ['kinds.slime', { kinds: { ...table.kinds, slime: 'nope' } }],
    ['kinds.slime', { kinds: { ...table.kinds, slime: { pictures: [] } } }],
    [
        'kinds.slime.every',
        { kinds: { ...table.kinds, slime: { pictures: ['slime'], every: 0 } } },
    ],
    ['statuses.wet', { statuses: { wet: 'flame' } }],
    [
        'pictures.slime.pixels[1]',
        {
            pictures: {
                ...table.pictures,
                slime: { pixels: ['gg', 'g'], colors: { g: 'green' } },
            },
        },
    ],
    [
        'pictures.slime.pixels[0]',
        {
            pictures: {
                ...table.pictures,
                slime: { pixels: ['gx'], colors: { g: 'green' } },
            },
        },
    ],
])('a mistake is refused at %s', (path, change) => {
    expect(() => checkSprites(spec, { ...table, ...change })).toThrow(
        `Invalid sprites at ${path}:`,
    );
});

test('Chain Reaction has a picture for every kind', () => {
    checkSprites(chainReactionExample, chainSprites);
});
