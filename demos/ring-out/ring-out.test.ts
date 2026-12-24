import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { ringOut } from './game';

type Player = (snapshot: GameSnapshot) => Point | undefined;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const holes = ringOut.spawns
    .filter(({ kind }) => kind === 'hole')
    .map(({ at }) => at);
const nearest = (to: Point) =>
    [...holes].sort((a, b) => gap(a, to) - gap(b, to))[0];

/** Keeps a whirlpool between itself and the crowd, and walks around them. */
const lure: Player = ({ entities }) => {
    const hero = entities.find(({ kind }) => kind === 'hero');
    const foes = entities.filter(({ kind }) => /imp|brute/.test(kind));
    if (!hero || foes.length === 0) return undefined;
    const { at } = hero;
    const crowd = {
        x: foes.reduce((sum, foe) => sum + foe.at.x, 0) / foes.length,
        y: foes.reduce((sum, foe) => sum + foe.at.y, 0) / foes.length,
    };
    const bait = nearest(crowd);
    const far = gap(bait, crowd) || 1;
    const goal = {
        x: bait.x + ((bait.x - crowd.x) / far) * 4.6,
        y: bait.y + ((bait.y - crowd.y) / far) * 4.6,
    };
    const way = gap(at, goal);
    if (way < 0.5) return at;
    let x = (goal.x - at.x) / way;
    let y = (goal.y - at.y) / way;
    const danger = nearest(at);
    const near = gap(at, danger);
    if (near < 4.2) {
        const out = {
            x: (at.x - danger.x) / near,
            y: (at.y - danger.y) / near,
        };
        const inward = Math.min(0, x * out.x + y * out.y);
        x += out.x * (0.5 - inward);
        y += out.y * (0.5 - inward);
    }
    return { x: at.x + x * 3, y: at.y + y * 3 };
};

function play(player: Player) {
    const sim = createSimulation(ringOut);
    let last = sim.snapshot();
    let most = 0;
    while (last.status === 'running') {
        last = sim.step(player(last));
        most = Math.max(most, last.entities.length);
    }
    return { last, most };
}

test('luring the crowd past the whirlpools wins with time to spare', () => {
    const { last, most } = play(lure);
    expect(last.status).toBe('won');
    expect(last.tick).toBeGreaterThan(360);
    expect(last.tick).toBeLessThan(900);
    expect(most).toBeLessThanOrEqual(ringOut.limits.entities);
    expect(play(lure).last).toEqual(last);
});

test('standing still gets you shoved in, though no rule says so', () => {
    const { last } = play(() => undefined);
    expect(last).toMatchObject({ status: 'lost', counters: { fallen: 1 } });
});
