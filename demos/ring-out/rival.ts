/**
 * How the rivals think. Each one looks a moment ahead: it imagines skating every
 * way it could, with everybody else sliding on and bumping into each other, and
 * takes the way that ends best. It is told what is good, such as you in the water, a
 * fish or a place behind you, and what is bad, such as the edge. How to get there,
 * and when to send a seal at you, comes from looking.
 *
 * Before it charges it stops and glares, so that whoever watches can step aside.
 */
import type { GameSnapshot, Order } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { HERO_TOP, MIDDLE, REACH, THRUST } from './spec';

type Entity = GameSnapshot['entities'][number];
/** Someone who slides, as a rival imagines it. */
type Body = {
    id: number;
    kind: string;
    radius: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    out: boolean;
    /** How fast it comes at whoever imagines it, or 0 if it only slides on. */
    comes: number;
};

/** How well one of them thinks and skates. */
export type Wits = Readonly<{
    /** Ticks it looks ahead. */
    ahead: number;
    /** Ticks between two thoughts, so also how late it reacts. */
    every: number;
    /** The fastest it skates. */
    top: number;
    /** The fastest it charges. 0 never charges. */
    charge: number;
    /** Ticks it glares before that. */
    glares: number;
    /** Ticks it rests after that. */
    rests: number;
    /** It expects you to come straight at it, so it steps aside and lets you slide past. */
    reads?: true;
}>;

export const WITS: Readonly<Record<string, Wits>> = {
    pup: { ahead: 9, every: 8, top: 0.2, charge: 0, glares: 0, rests: 0 },
    bull: { ahead: 14, every: 4, top: 0.3, charge: 0.6, glares: 14, rests: 14 },
    sly: {
        ahead: 14,
        every: 3,
        top: 0.38,
        charge: 0.52,
        glares: 10,
        rests: 8,
        reads: true,
    },
    boss: {
        ahead: 16,
        every: 4,
        top: 0.24,
        charge: 0.45,
        glares: 18,
        rests: 24,
    },
};

const WAYS: readonly Point[] = [
    { x: 0, y: 0 },
    ...Array.from({ length: 16 }, (_, i) => ({
        x: Math.cos((i / 8) * Math.PI),
        y: Math.sin((i / 8) * Math.PI),
    })),
];

const skates = ({ kind }: { kind: string }) =>
    kind === 'hero' || Object.hasOwn(WITS, kind);
const slides = (one: { kind: string }) => one.kind === 'seal' || skates(one);
/** Faster than `Math.hypot`, and the same in every browser. */
const long = (x: number, y: number) => Math.sqrt(x * x + y * y);
const gap = (a: Point, b: Point) => long(a.x - b.x, a.y - b.y);

/** Remembers where everybody was, to know how fast they go. */
export function createWatch() {
    let was = new Map<number, Point>();
    let then = -1;
    return ({ entities, tick }: GameSnapshot) => {
        const old = tick > then ? was : new Map<number, Point>();
        const since = Math.max(1, tick - then);
        then = tick;
        was = new Map();
        const bodies: Body[] = [];
        for (const { id, kind, at, radius, statuses } of entities) {
            if (!slides({ kind })) continue;
            const last = old.get(id) ?? at;
            was.set(id, at);
            bodies.push({
                id,
                kind,
                radius,
                x: at.x,
                y: at.y,
                vx: (at.x - last.x) / since,
                vy: (at.y - last.y) / since,
                out: false,
                comes: statuses?.includes('angry') ? WITS[kind].charge : 0,
            });
        }
        return bodies;
    };
}

/** Where the water is now. */
function readWater(entities: readonly Entity[]) {
    const ring: Point[] = [];
    const holes: Point[] = [];
    /** Still ice, but not for long. */
    const cracks: Point[] = [];
    /** How far from the middle nobody has to look for the ring. */
    let safe = Number.POSITIVE_INFINITY;
    for (const { kind, at } of entities) {
        if (kind === 'hole') holes.push(at);
        else if (kind === 'sea' || kind === 'melt' || kind === 'crack') {
            (kind === 'crack' ? cracks : ring).push(at);
            safe = Math.min(safe, gap(at, MIDDLE) - REACH);
        }
    }
    const near = (all: readonly Point[], x: number, y: number) =>
        all.some((at) => (at.x - x) ** 2 + (at.y - y) ** 2 < REACH ** 2);
    return {
        safe,
        holes,
        cracked: (x: number, y: number) => near(cracks, x, y),
        wet: (x: number, y: number) =>
            near(holes, x, y) ||
            ((x - MIDDLE.x) ** 2 + (y - MIDDLE.y) ** 2 > safe ** 2 &&
                near(ring, x, y)),
    };
}
type Water = ReturnType<typeof readWater>;

/** Two of them meet, about as the rules say. */
function bump(one: Body, two: Body) {
    const x = two.x - one.x;
    const y = two.y - one.y;
    const reach = one.radius + two.radius;
    const square = x * x + y * y;
    if (square >= reach * reach || square === 0) return;
    const far = Math.sqrt(square);
    const nx = x / far;
    const ny = y / far;
    const closing = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny;
    if (closing <= 0) return;
    const [a, b] = [skates(one), skates(two)];
    const gives = a === b ? 0.5 : a ? 0.85 : 0.15;
    const kick = closing > 0.16 ? 0.18 : 0;
    const by = 1.85 * closing;
    const back = by * (1 - gives) + (b ? kick : 0);
    const on = by * gives + (a ? kick : 0);
    one.vx -= nx * back;
    one.vy -= ny * back;
    two.vx += nx * on;
    two.vy += ny * on;
}

/** Speeds up towards how it wants to go, as fast as the ice lets it. */
function skate(one: Body, x: number, y: number) {
    const [ax, ay] = [x - one.vx, y - one.vy];
    const pull = Math.max(1, long(ax, ay) / (THRUST * 0.6));
    one.vx += ax / pull;
    one.vy += ay / pull;
}

/** How a way of skating would end. */
type Fate = { worth: number; hits: boolean };

/** What someone is after. */
export type Aims = Readonly<{
    /** Whom it wants in the water, and how much. */
    prey: (body: { kind: string }) => number;
    /** What it wants to pick up. */
    treats: readonly Point[];
    /** How much it minds the edge. */
    fears: number;
}>;

/** Imagines skating one way for a while, and says what that is worth. */
function imagine(
    me: Body,
    others: readonly Body[],
    way: Point,
    { top, ahead }: Pick<Wits, 'top' | 'ahead'>,
    water: Water,
    { prey, treats, fears }: Aims,
): Fate {
    const self = { ...me };
    const all = [self, ...others.map((one) => ({ ...one }))];
    let worth = 0;
    let hits = false;
    let treat = 0;
    for (let tick = 0; tick < ahead; tick++) {
        skate(self, way.x * top, way.y * top);
        for (const one of all) {
            if (!one.comes || one.out) continue;
            const far = Math.max(0.1, gap(one, self));
            skate(
                one,
                ((self.x - one.x) / far) * one.comes,
                ((self.y - one.y) / far) * one.comes,
            );
        }
        for (const one of all) {
            if (one.out) continue;
            one.x += one.vx;
            one.y += one.vy;
            if (!water.wet(one.x, one.y)) continue;
            one.out = true;
            // Sooner is surer.
            const sure = 1 - (tick / ahead) * 0.5;
            if (one === self) return { worth: worth - 1000 * sure, hits };
            worth += prey(one) * sure;
        }
        for (let i = 0; i < all.length; i++) {
            if (all[i].out) continue;
            for (let j = i + 1; j < all.length; j++) {
                if (all[j].out) continue;
                const { vx, vy } = all[j];
                bump(all[i], all[j]);
                if (i === 0 && prey(all[j]) > 100)
                    hits ||= long(all[j].vx - vx, all[j].vy - vy) > 0.25;
            }
        }
        for (const at of treats)
            if (!treat && gap(at, self) < self.radius + 0.6)
                treat = 45 * (1 - tick / ahead / 2);
    }
    worth += treat;
    /** How close to the edge someone ends, counting where they still slide. 1 is in the water. */
    const danger = ({ x, y, vx, vy }: Body) =>
        long(x + vx * 9 - MIDDLE.x, y + vy * 9 - MIDDLE.y) /
        Math.max(2, water.safe);
    worth -= fears * Math.max(0, danger(self) - 0.6);
    if (water.cracked(self.x, self.y)) worth -= 120;
    for (const hole of water.holes)
        worth -= 90 * Math.max(0, 1 - gap(hole, self) / (REACH + 2.2));
    let nearest = Number.POSITIVE_INFINITY;
    for (const one of all) {
        if (one === self || one.out) continue;
        const want = prey(one);
        if (!want) continue;
        worth += want * 0.16 * Math.min(1.4, danger(one));
        if (want < 100) continue;
        // The best place is on the inner side of them, to shove them outward.
        const far = gap(one, MIDDLE);
        const side = Math.min(2.6, far) / Math.max(0.1, far);
        const spot = {
            x: one.x + (MIDDLE.x - one.x) * side,
            y: one.y + (MIDDLE.y - one.y) * side,
        };
        nearest = Math.min(nearest, gap(spot, self));
    }
    if (Number.isFinite(nearest)) worth -= nearest * 4;
    let snack = Number.POSITIVE_INFINITY;
    if (!treat) for (const at of treats) snack = Math.min(snack, gap(at, self));
    if (Number.isFinite(snack)) worth -= Math.min(snack, 8) * 3.2;
    return { worth, hits };
}

const TREATS = ['fish', 'star', 'horn', 'snow'];

/** What all of them see alike, so that it is read once in a tick. */
function readIce({ entities }: GameSnapshot) {
    const water = readWater(entities);
    const treats = entities
        .filter(
            ({ kind, at }) => TREATS.includes(kind) && !water.wet(at.x, at.y),
        )
        .map(({ at }) => at);
    return { water, treats };
}

/** The best way to skate now. */
export function choose(
    { water, treats }: ReturnType<typeof readIce>,
    bodies: readonly Body[],
    me: Body,
    wits: Pick<Wits, 'top' | 'ahead'>,
    { prey, fears }: Omit<Aims, 'treats'>,
    keeps?: Point,
): Fate & { way: Point } {
    const others = bodies.filter(({ id }) => id !== me.id);
    let best: (Fate & { way: Point }) | undefined;
    for (const way of WAYS) {
        const fate = imagine(me, others, way, wits, water, {
            prey,
            treats,
            fears,
        });
        if (way === keeps) fate.worth += 6;
        if (!best || fate.worth > best.worth) best = { ...fate, way };
    }
    return best as Fate & { way: Point };
}

/** The push that brings someone to the speed they want. */
export function pushFor(me: Body, way: Point, top: number): Point {
    const x = (way.x * top - me.vx) / THRUST;
    const y = (way.y * top - me.vy) / THRUST;
    const far = Math.max(1, long(x, y));
    return { x: x / far, y: y / far };
}

type Mood = {
    way: Point;
    thinks: number;
    doing: 'skates' | 'glares' | 'charges' | 'rests';
    until: number;
};

/** Leads every rival, each with its own wits. */
export function createRivals(): Player {
    const watch = createWatch();
    let moods = new Map<number, Mood>();
    let then = -1;
    const wants = {
        prey: ({ kind }: { kind: string }) =>
            kind === 'hero' ? 500 : kind === 'seal' ? 14 : 0,
        fears: 260,
    };
    return (now, order) => {
        const { tick } = now;
        if (tick <= then) moods = new Map();
        then = tick;
        const bodies = watch(now);
        const hero = bodies.find(({ kind }) => kind === 'hero');
        let ice: ReturnType<typeof readIce> | undefined;
        for (const me of bodies) {
            const wits = WITS[me.kind];
            if (!wits) continue;
            const mood: Mood = moods.get(me.id) ?? {
                way: { x: 0, y: 0 },
                // A moment to look around, and never all at once.
                thinks: tick + 12 + (me.id % 3),
                doing: 'skates',
                until: 0,
            };
            moods.set(me.id, mood);
            if (mood.doing !== 'skates' && tick >= mood.until) {
                mood.doing =
                    mood.doing === 'glares'
                        ? 'charges'
                        : mood.doing === 'charges' && wits.rests
                          ? 'rests'
                          : 'skates';
                mood.until =
                    tick + (mood.doing === 'charges' ? 18 : wits.rests);
                mood.thinks = tick;
            }
            // Nobody stands and stares with their back to the water.
            const cornered = gap(me, MIDDLE) > 5.8;
            if (mood.doing === 'glares' && cornered) {
                mood.doing = 'skates';
                mood.thinks = tick;
            }
            const top = mood.doing === 'charges' ? wits.charge : wits.top;
            if (tick >= mood.thinks) {
                mood.thinks = tick + wits.every;
                ice ??= readIce(now);
                const seen = { top, ahead: wits.ahead };
                const all = wits.reads
                    ? bodies.map((one) =>
                          one.kind === 'hero' && gap(one, me) < 7
                              ? { ...one, comes: HERO_TOP }
                              : one,
                      )
                    : bodies;
                const plan = choose(ice, all, me, seen, wants, mood.way);
                mood.way = plan.way;
                if (
                    mood.doing === 'skates' &&
                    wits.charge &&
                    hero &&
                    !cornered &&
                    // Farther away, it couldn't get there in time.
                    gap(hero, me) < 8
                ) {
                    // Would a charge from here get somewhere?
                    const fast = { top: wits.charge, ahead: wits.ahead };
                    const rush = choose(ice, bodies, me, fast, wants);
                    if (rush.hits && rush.worth > 0) {
                        mood.doing = 'glares';
                        mood.until = tick + wits.glares;
                    }
                }
            }
            const angry = mood.doing === 'glares' || mood.doing === 'charges';
            const still = mood.doing === 'glares' || mood.doing === 'rests';
            const aim = pushFor(me, mood.way, still ? 0 : top);
            const given: Order = {
                command: angry ? 'charge' : 'skate',
                target: me.id,
                aim,
            };
            if (aim.x || aim.y || angry)
                order(
                    aim.x || aim.y
                        ? given
                        : { ...given, aim: { x: 0.01, y: 0 } },
                );
        }
        return undefined;
    };
}

/** Plays as the player does, with the same way of thinking. For the bots. */
export function createThinker(
    wits: Pick<Wits, 'ahead' | 'every'> & Pick<Aims, 'fears'>,
): Player {
    const watch = createWatch();
    let way: Point = { x: 0, y: 0 };
    let next = 0;
    return (now, order) => {
        if (now.tick === 0) next = 0;
        const bodies = watch(now);
        const me = bodies.find(({ kind }) => kind === 'hero');
        if (!me) return undefined;
        if (now.tick >= next) {
            next = now.tick + wits.every;
            const seen = { top: HERO_TOP, ahead: wits.ahead };
            const wants = {
                prey: ({ kind }: { kind: string }) =>
                    kind === 'seal' ? 25 : kind === 'hero' ? 0 : 600,
                fears: wits.fears,
            };
            way = choose(readIce(now), bodies, me, seen, wants, way).way;
        }
        const aim = pushFor(me, way, HERO_TOP);
        if (aim.x || aim.y) order({ command: 'skate', target: me.id, aim });
        return undefined;
    };
}
