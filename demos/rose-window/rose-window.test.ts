import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { BALL, LAMP, LIVES, ROSE, lampIn, levels, panes, rules } from './spec';

const start = { level: 1, seed: 2, carried: {} };
const TOP = LAMP.y - lampIn(1) - BALL;
/** The room with only these in it, and one pane far away. */
function room(extra: readonly Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        // No new light, and no life lost, when there is none.
        transitions: [],
        spawns: [
            ...spec.spawns.filter(({ kind }) =>
                ['lamp', 'floor', 'well', 'rose', 'knock'].includes(kind),
            ),
            put('honey', 1.2, 1),
            ...extra,
        ],
    };
}
const put = (
    kind: string,
    x: number,
    y: number,
    velocity = { x: 0, y: 0 },
): Spawn => ({ kind, tick: 0, at: { x, y }, velocity });
function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}
type State = ReturnType<typeof run>[number];
const find = (state: State, wanted: string) =>
    state.entities.filter(({ kind }) => kind === wanted);

test('every window is the same on both sides and has each special pane', () => {
    for (let seed = 1; seed <= 12; seed++) {
        const glass = panes({ level: seed, seed, carried: {} });
        const has = (kind: string, x: number, y: number) =>
            glass.some(
                (one) =>
                    one.kind === kind &&
                    one.at.y === y &&
                    Math.abs(one.at.x - x) < 0.001,
            );
        for (const { kind, at } of glass)
            expect(has(kind, 2 * ROSE.x - at.x, at.y)).toBe(true);
        for (const kind of ['ruby', 'frost', 'gold'])
            expect(glass.some((one) => one.kind === kind)).toBe(true);
        expect(glass.length).toBeGreaterThan(30);
    }
});

test('where the light lands on the lamp says where it goes', () => {
    const goes = (x: number) => {
        const states = run(
            room([put('ball', ROSE.x + x, TOP - 1, { x: 0, y: 0.3 })]),
            12,
        );
        const [ball] = find(states[11], 'ball');
        return ball.at.x - ROSE.x - x;
    };
    expect(goes(-1)).toBeLessThan(-0.5);
    expect(goes(1)).toBeGreaterThan(0.5);
    expect(goes(0)).toBeCloseTo(0);
});

test('glass turns the light back, but frozen glass does not', () => {
    const ball = put('ball', 4, 21, { x: 0, y: -0.4 });
    const plain = run(room([ball, put('sea', 4, 19)]), 14)[13];
    expect(find(plain, 'sea')).toHaveLength(0);
    expect(find(plain, 'ball')[0].at.y).toBeGreaterThan(20);
    const frozen = run(
        room([{ ...ball, tick: 4 }, put('chill', 4, 19), put('sea', 4, 19)]),
        18,
    )[17];
    expect(find(frozen, 'sea')).toHaveLength(0);
    expect(find(frozen, 'ball')[0].at.y).toBeLessThan(18);
});

test('fire spreads to some of the glass beside it, and frozen glass makes steam', () => {
    const wall = Array.from({ length: 8 }, (_, i) =>
        put('plum', 2 + 2.1 * i, 19),
    );
    const burnt = run(
        room([
            put('fire', 4, 19),
            put('fire', 8, 19),
            put('fire', 12, 19),
            ...wall,
        ]),
        200,
    )[199];
    expect(find(burnt, 'plum').length).toBeLessThan(8);
    const states = run(
        room([
            put('chill', 8, 19),
            { ...put('fire', 8, 19), tick: 3 },
            ...wall,
        ]),
        30,
    );
    expect(states.some((state) => find(state, 'steam').length > 0)).toBe(true);
    // Everything near goes, and the far ones stay.
    const after = find(states[29], 'plum').map(({ at }) => Math.abs(at.x - 8));
    expect(Math.min(...after)).toBeGreaterThan(3);
    expect(after.length).toBeGreaterThan(0);
});

test('a lens makes the lamp wide and a cinder makes it small', () => {
    const wide = (kind: string) =>
        find(run(room([put(kind, ROSE.x, 24)]), 40)[39], 'lamp')[0].radius;
    expect(wide('fallingLens')).toBeGreaterThan(lampIn(1));
    expect(wide('cinder')).toBeLessThan(lampIn(1));
});

test('a lost light costs one life and another comes', () => {
    const states = run(rules(start), 1500);
    const lives = states.map(({ counters }) => counters.lives);
    const loss = lives.indexOf(LIVES - 1);
    expect(loss).toBeGreaterThan(0);
    expect(lives[loss + 20]).toBe(LIVES - 1);
    expect(find(states[loss + 30], 'ball')).toHaveLength(1);
});

test('aiming gets further than an unsteady hand, and that than standing still', () => {
    const total = (name: keyof typeof players, seeds: number) => {
        const games = playLevels(
            {
                ...levels,
                spec: (s) => levels.spec({ ...s, level: s.level + 7 }),
            },
            players[name],
            seeds,
        );
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.reduce((sum, { score }) => sum + score, 0);
    };
    const idle = total('idle', 3);
    const casual = total('casual', 3);
    expect(casual).toBeGreaterThan(idle);
    expect(total('keeper', 1)).toBeGreaterThan(casual / 3);
});
