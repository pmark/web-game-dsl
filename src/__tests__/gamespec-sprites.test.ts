import { sprites as chainSprites } from '../../demos/chain-reaction/art';
import { seaAt } from '../../demos/chain-reaction/levels';
import { rules as chainRules } from '../../demos/chain-reaction/spec';
import type { GameSnapshot } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';
import {
    type SpriteTable,
    checkSprites,
    createSprites,
    drawAim,
    svgPicture,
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
            createRadialGradient: () => ({ addColorStop() {} }),
            fillRect: (x: number, y: number) =>
                log.push(`${g.fillStyle} ${x},${y}`),
            translate() {},
            save() {},
            restore() {},
            rotate: (by: number) => log.push(`turn ${by.toFixed(2)}`),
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
        return flipped(i + 1, x);
    });
    expect(seen).toEqual([true, true, false]);
});

test('tilts points a picture along its path, a little more each tick', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, {
        ...table,
        kinds: { ...table.kinds, slime: { pictures: ['slime'], tilts: 1 } },
    });
    sprites.resize(10);
    /** The turn it is drawn with after moving by this much for some ticks. */
    const turn = (dx: number, dy: number, ticks: number) => {
        const at = (i: number) => ({
            ...entity(1, 'slime'),
            at: { x: 5 + dx * i, y: 5 + dy * i },
        });
        sprites.ticked(snapshot(0, at(0)), snapshot(1, at(0)));
        for (let i = 0; i < ticks; i++)
            sprites.ticked(snapshot(i + 1, at(i)), snapshot(i + 2, at(i + 1)));
        screen.length = 0;
        sprites.draw(g, frame(ticks + 1.999, [at(ticks)]));
        const drawn = screen.find((line) => line.startsWith('turn'));
        return Number(drawn?.slice(5) ?? 0);
    };
    expect(turn(0.1, 0, 5)).toBeCloseTo(0);
    // Down to the right is 45 degrees, reached over some ticks.
    expect(turn(0.1, 0.1, 1)).toBeCloseTo(0.24, 1);
    expect(turn(0.1, 0.1, 30)).toBeCloseTo(Math.PI / 4, 1);
    expect(turn(0.1, -0.1, 30)).toBeCloseTo(-Math.PI / 4, 1);
});

test('lies leans a picture with the land under it, once the page gives that', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, {
        ...table,
        kinds: { ...table.kinds, slime: { pictures: ['slime'], lies: true } },
    });
    sprites.resize(10);
    const turn = () => {
        screen.length = 0;
        sprites.draw(g, frame(1.5, [entity(1, 'slime')]));
        return Number(screen.find((l) => l.startsWith('turn'))?.slice(5));
    };
    expect(turn()).toBeCloseTo(0);
    sprites.land({ slope: () => 1 });
    expect(turn()).toBeCloseTo(Math.PI / 4, 1);
});

test('heads turns a picture all the way round, by the short way', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, {
        ...table,
        kinds: { ...table.kinds, slime: { pictures: ['slime'], heads: true } },
    });
    sprites.resize(10);
    let tick = 0;
    let at = { x: 5, y: 5 };
    /** The turn it is drawn with after going this way for some ticks. */
    const go = (dx: number, dy: number, ticks: number) => {
        for (let i = 0; i < ticks; i++) {
            const next = { x: at.x + dx, y: at.y + dy };
            const [was, is] = [at, next].map((at) => ({
                ...entity(1, 'slime'),
                at,
            }));
            sprites.ticked(snapshot(tick, was), snapshot(++tick, is));
            at = next;
        }
        screen.length = 0;
        sprites.draw(g, frame(tick + 0.999, [{ ...entity(1, 'slime'), at }]));
        const drawn = screen.find((line) => line.startsWith('turn'));
        return Number(drawn?.slice(5));
    };
    // Left and up, then left and down. The short way is past straight left.
    const up = go(-0.1, -0.1, 30);
    expect(up).toBeCloseTo((-3 * Math.PI) / 4, 1);
    const down = go(-0.1, 0.1, 30);
    expect(down).toBeCloseTo((-5 * Math.PI) / 4, 1);
    expect(go(0, 0, 5)).toBeCloseTo(down, 1);
});

test('the jump to the other end of a world that goes round turns nothing', () => {
    const { screen, g } = browser();
    const round: GameSpec = {
        ...spec,
        arena: { ...spec.arena, loops: 'slime' },
    };
    const sprites = createSprites(round, table);
    sprites.resize(10);
    const [far, near] = [
        entity(1, 'slime', 4),
        entity(1, 'slime', 4.2 - round.arena.width),
    ];
    // Still a little to the right, the way its picture looks.
    sprites.ticked(snapshot(1, far), snapshot(2, near));
    sprites.draw(g, frame(2, [near]));
    expect(screen).not.toContain('scale -1');
});

test('smooth pictures rest on whole pixels, and move between them', () => {
    const { screen, g } = browser();
    Object.assign(globalThis, {
        Image: class {
            complete = true;
            naturalWidth = 20;
            naturalHeight = 20;
            width = 20;
            height = 20;
            log = [];
        },
    });
    const sprites = createSprites(spec, {
        ...table,
        pictures: { ...table.pictures, slime: svgPicture(20, 20, '') },
        kinds: { ...table.kinds, slime: 'slime' },
    });
    sprites.resize(10);
    const [was, is] = [entity(1, 'slime', 5), entity(1, 'slime', 5.03)];
    const place = () => {
        screen.length = 0;
        sprites.draw(g, frame(2.5, [is]));
        const [x] = screen.at(-1)?.slice(3).split(',') ?? [];
        return Number(x);
    };
    sprites.ticked(snapshot(1, was), snapshot(2, is));
    expect(place()).toBeCloseTo(40.3);
    sprites.ticked(snapshot(2, is), snapshot(3, is));
    expect(place()).toBe(40);
});

test('a creature keeps facing its way in the tick it dies', () => {
    const { screen, g } = browser();
    const sprites = createSprites(spec, table);
    sprites.resize(10);
    const [far, near] = [entity(1, 'slime', 5), entity(1, 'slime', 4)];
    sprites.ticked(snapshot(1, far), snapshot(2, near));
    sprites.ticked(snapshot(2, near), {
        ...snapshot(3),
        left: [{ ...near, cause: 'defeat' }],
    });
    sprites.draw(g, frame(2.5, [near]));
    expect(screen).toContain('scale -1');
});

test('a character outside the basic alphabet is one pixel', () => {
    const { screen, g } = browser();
    const slime = { pixels: ['🟩.🟩'], colors: { '🟩': 'green' } };
    const sprites = createSprites(spec, {
        ...table,
        pictures: { ...table.pictures, slime },
    });
    sprites.resize(10);
    sprites.draw(g, frame(0, [entity(1, 'slime')]));
    expect(screen.slice(0, 2)).toEqual(['green 0,0', 'green 2,0']);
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
    sprites.ticked(snapshot(8, whole), snapshot(9, wounded));
    expect(drawn(0)).toBe('at 40,40,20,20');
    sprites.ticked(snapshot(0, wounded), snapshot(1, wounded));
    expect(drawn(9)).toBe('at 40,40,20,20');
});

test.each<[string, Partial<SpriteTable>]>([
    ['kinds.slime', { kinds: { floor: 'floor', tally: null } }],
    ['kinds.goblin', { kinds: { ...table.kinds, goblin: 'slime' } }],
    ['kinds.slime', { kinds: { ...table.kinds, slime: 'nope' } }],
    [
        'kinds.slime.pictures',
        { kinds: { ...table.kinds, slime: { pictures: [] } } },
    ],
    // Mistakes that types would catch, but staging doesn't check types.
    ['kinds.slime.faces', look({ pictures: ['slime'], faces: 'up' })],
    ['kinds.slime.picture', look({ picture: 'slime' })],
    ['kinds.slime.pictures', look({ pictures: 'slime' })],
    ['table.status', { status: {} } as Partial<SpriteTable>],
    ['pictures.slime.circle', art({ circle: 5 })],
    [
        'pictures.slime.pixels[1]',
        art({ pixels: ['g', 5], colors: { g: 'red' } }),
    ],
    ['pictures.slime', art({})],
    ['pictures.slime', art({ pixel: ['g'] })],
    ['pictures.slime.colors', art({ pixels: ['g'] })],
    ['pictures.slime.tile.w', art({ file: 'a.png', tile: { x: 0, w: 8 } })],
    [
        'pictures.slime.tile',
        art({ file: 'a.png', tile: { x: 0, y: 0, width: 0, height: 8 } }),
    ],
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
    checkSprites(chainRules(seaAt(2)), chainSprites);
});

describe('drawAim', () => {
    /** Where the dots go for this aim, on a canvas of 10 pixels a unit. */
    function dots(aim?: { x: number; y: number }) {
        const drawn: { x: number; y: number; color: string }[] = [];
        const g = {
            fillStyle: '',
            save() {},
            restore() {},
            beginPath() {},
            fill() {},
            arc: (x: number, y: number) =>
                drawn.push({ x, y, color: g.fillStyle }),
        };
        const at = { x: 5, y: 5 };
        drawAim(g as unknown as CanvasRenderingContext2D, {
            entities: [
                { id: 1, kind: 'floor', at: { x: 1, y: 1 }, radius: 1 },
                { id: 2, kind: 'slime', at, radius: 1 },
            ],
            tick: 0,
            unit: 10,
            seconds: 0,
            ...(aim && { flick: { target: 2, aim } }),
        });
        return drawn;
    }

    test('runs from the edge of what it sends off, the way it will go', () => {
        const [first, second] = dots({ x: 0, y: -0.5 });
        expect([first.x, first.y]).toEqual([50, expect.closeTo(37)]);
        expect([second.x, second.y]).toEqual([50, expect.closeTo(27)]);
    });

    test('is longer for a harder pull, and changes color at full strength', () => {
        const soft = dots({ x: 0.3, y: 0 });
        const hard = dots({ x: 0.6, y: 0.8 });
        expect(hard.length).toBeGreaterThan(soft.length);
        expect(hard[0].color).not.toBe(soft[0].color);
    });

    test('draws nothing without a pull', () => {
        expect(dots()).toEqual([]);
        expect(dots({ x: 0, y: 0 })).toEqual([]);
    });
});

function look(slime: object) {
    return { kinds: { ...table.kinds, slime } } as Partial<SpriteTable>;
}
function art(slime: object) {
    return { pictures: { ...table.pictures, slime } } as Partial<SpriteTable>;
}

test('a ring is drawn as arcs that turn, faster inside', () => {
    const arcs: number[][] = [];
    const g = new Proxy({} as CanvasRenderingContext2D, {
        get: (_, name) =>
            name === 'arc'
                ? (...numbers: number[]) => arcs.push(numbers)
                : () => undefined,
        set: () => true,
    });
    const rings = (picture: object) =>
        createSprites(spec, {
            pictures: { ...table.pictures, slime: picture as never },
            kinds: table.kinds,
        });
    const sprites = rings({ ring: '#fff', rings: 2, arcs: 3, turns: 3 });
    sprites.resize(10);
    const at = (tick: number) => {
        arcs.length = 0;
        sprites.draw(g, frame(tick, [entity(1, 'slime')]));
        return arcs.map(([, , wide, start]) => [wide, start]);
    };
    const [before, after] = [at(0), at(1)];
    expect(before.map(([wide]) => wide / before[0][0])).toEqual([
        1, 1, 1, 0.5, 0.5, 0.5,
    ]);
    const turned = before.map(([, start], i) => after[i][1] - start);
    expect(turned[0]).toBeCloseTo(Math.PI / 60);
    expect(turned[3]).toBeCloseTo(Math.PI / 30);
    expect(() => rings({ ring: '#fff', arcs: 0 })).toThrow('arcs');
    expect(() => rings({ ring: 5 })).toThrow('a color');
});

describe('a leader and its swarm', () => {
    const drawn = (look: object, tick: number, id = 1) => {
        const alphas: number[] = [];
        const { screen, made, g } = browser();
        let alpha = 1;
        Object.defineProperty(g, 'globalAlpha', {
            get: () => alpha,
            set: (value: number) => {
                alpha = value;
                alphas.push(value);
            },
        });
        const sprites = createSprites(spec, {
            ...table,
            kinds: { ...table.kinds, slime: { pictures: ['slime'], ...look } },
        });
        sprites.resize(10);
        sprites.draw(g, frame(tick, [entity(id, 'slime')]));
        const places = screen
            .filter((line) => line.startsWith('at'))
            .map((line) => line.slice(3).split(',').map(Number));
        return { places, alphas, made };
    };

    test('recedes makes a picture paler, and only that one', () => {
        const { alphas, places } = drawn({ recedes: 0.5 }, 0);
        expect(alphas).toEqual([0.75, 1]);
        expect(places).toEqual([[40, 40, 20, 20]]);
    });

    test('sways moves each picture a little in its own way', () => {
        const at = (tick: number, id: number) =>
            drawn({ sways: 0.2 }, tick, id).places[0];
        expect(at(3, 1)).not.toEqual(at(9, 1));
        expect(at(3, 1)).not.toEqual(at(3, 2));
        for (let tick = 0; tick < 60; tick += 7)
            for (const value of at(tick, 3).slice(0, 2))
                expect(Math.abs(value - 40)).toBeLessThanOrEqual(3);
    });

    test('glow puts a larger light behind the picture', () => {
        const { places, alphas } = drawn({ glow: 'gold' }, 0);
        expect(places).toEqual([
            [30, 30, 40, 40],
            [40, 40, 20, 20],
        ]);
        expect(alphas.at(-1)).toBe(1);
    });

    test('a number out of range is refused', () => {
        for (const look of [{ recedes: 2 }, { sways: -1 }])
            expect(() =>
                checkSprites(spec, {
                    ...table,
                    kinds: {
                        ...table.kinds,
                        slime: { pictures: ['slime'], ...look },
                    },
                }),
            ).toThrow(/kinds\.slime\.(recedes|sways)/);
    });
});
