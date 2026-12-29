/**
 * Peeling, as a few rules about small patches of skin. Nothing here draws.
 *
 * The skin is a net of cells that cover a ball. A cell is held down by glue, and
 * to its neighbors by bonds. Pulling stretches bonds, and then:
 *
 * - Glue lets go little by little. The harder a cell is pulled, the sooner it does.
 * - A bond that is stretched too far for too long tears.
 *
 * So a slow pull gives the glue time, and lifts a wide sheet. A fast one tears the
 * sheet's sides, and leaves a narrow strip. A wide sheet needs more force, which all
 * runs through the skin near the hand, and tears first where the skin is weak.
 * None of that is written anywhere: it comes from the two rules.
 *
 * The ball has a radius of 1 and its middle is at 0. `z` points at the player, and
 * the table is behind the ball. Times are in seconds.
 */
import { randomFrom } from '../../src/gamespec/random';

export type Vector = readonly [x: number, y: number, z: number];

/** What a skin is like. Another fruit, or a sticker, is another set of numbers. */
export type Skin = Readonly<{
    /** Cells along one side of each of the 20 faces of the net. The net has 10 times its square, plus 2. */
    detail: number;
    /** The pull that a cell's glue can take for good. */
    glue: number;
    /** How much of its lift skin passes on to its neighbors. Near 1, it comes loose far around the hand. */
    spread: number;
    /** How fast glue lets go under twice that pull, in cells per second. */
    release: number;
    /** How far a bond stretches before it starts to tear, as a part of its length. */
    strength: number;
    /** How fast a bond tears when it is stretched twice that far. */
    tearing: number;
    /** How easily bonds stretch. */
    give: number;
    /** How easily the skin bends. A small number keeps its curl. */
    bend: number;
    /** Weak spots, where it splits first. */
    spots: Readonly<{ count: number; radius: number; strength: number }>;
}>;

export const ORANGE: Skin = {
    detail: 10,
    glue: 0.0014,
    spread: 0.85,
    release: 2,
    strength: 0.4,
    tearing: 40,
    give: 0.25,
    bend: 6,
    spots: { count: 9, radius: 0.24, strength: 0.25 },
};

/** Behind this the table is. */
export const TABLE = -1.06;
/** Ticks in a second. */
export const TICKS = 60;
const SUBSTEPS = 4;
/** How high skin lies on other skin. */
const THICK = 0.06;
const GRAVITY = 5;
/** Cells left alone in an island this small fall off by themselves. */
const CRUMB = 7;
/** How far from the middle a piece comes to lie, and how hard it is pushed there. */
const CLEAR = 1.3;
const PUSH = 12;
/** Where the player looks from. The ball rolls to keep the peeling edge there. */
const FRONT: Vector = [0, -0.2, 0.98];

export type Happening =
    /** A cell came loose. */
    | 'peel'
    /** A bond tore. */
    | 'tear'
    /** A piece came off, large enough to count. */
    | 'piece'
    /** All of the skin is off. */
    | 'bare';

/** The cells, their neighbors in a ring, and the bonds between them. It never changes. */
export type Net = ReturnType<typeof createNet>;

const cross = (a: Vector, b: Vector): [number, number, number] => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function unit(a: Vector): [number, number, number] {
    const length = Math.hypot(...a) || 1;
    return [a[0] / length, a[1] / length, a[2] / length];
}

function createNet(detail: number, seed: number) {
    const golden = (1 + Math.sqrt(5)) / 2;
    const corners: Vector[] = [];
    for (const one of [-1, 1])
        for (const two of [-golden, golden])
            corners.push([0, one, two], [one, two, 0], [two, 0, one]);
    const faces: [number, number, number][] = [];
    const near = (a: number, b: number) =>
        Math.hypot(...corners[a].map((v, i) => v - corners[b][i])) < 2.1;
    for (let a = 0; a < 12; a++)
        for (let b = a + 1; b < 12; b++)
            for (let c = b + 1; c < 12; c++)
                if (near(a, b) && near(b, c) && near(a, c))
                    faces.push(
                        dot(cross(corners[a], corners[b]), corners[c]) > 0
                            ? [a, b, c]
                            : [a, c, b],
                    );

    const at: [number, number, number][] = [];
    const known = new Map<string, number>();
    function cell(point: Vector) {
        const key = point.map((v) => Math.round(v * 1e4)).join();
        let index = known.get(key);
        if (index === undefined) {
            index = at.length;
            known.set(key, index);
            at.push(unit(point));
        }
        return index;
    }
    const triangles: [number, number, number][] = [];
    for (const face of faces) {
        const [a, b, c] = face.map((corner) => corners[corner]);
        const place = (i: number, j: number) => {
            const k = detail - i - j;
            return cell([
                (a[0] * k + b[0] * i + c[0] * j) / detail,
                (a[1] * k + b[1] * i + c[1] * j) / detail,
                (a[2] * k + b[2] * i + c[2] * j) / detail,
            ]);
        };
        for (let i = 0; i < detail; i++)
            for (let j = 0; j < detail - i; j++) {
                triangles.push([place(i, j), place(i + 1, j), place(i, j + 1)]);
                if (j < detail - i - 1)
                    triangles.push([
                        place(i + 1, j),
                        place(i + 1, j + 1),
                        place(i, j + 1),
                    ]);
            }
    }
    // Uneven cells tear along uneven lines.
    const luck = randomFrom(seed, 'net');
    const wobble = 0.36 / detail;
    const cells = at.length;
    const rest = new Float32Array(cells * 3);
    at.forEach((point, i) => {
        const moved = unit([
            point[0] + (luck.next() - 0.5) * wobble,
            point[1] + (luck.next() - 0.5) * wobble,
            point[2] + (luck.next() - 0.5) * wobble,
        ]);
        rest.set(moved, i * 3);
    });

    // The neighbors of each cell in a ring, counterclockwise from outside.
    const after: Map<number, number>[] = at.map(() => new Map());
    for (const [a, b, c] of triangles) {
        after[a].set(b, c);
        after[b].set(c, a);
        after[c].set(a, b);
    }
    const ring = new Int16Array(cells * 6).fill(-1);
    const bondAt = new Int16Array(cells * 6).fill(-1);
    const sides = new Uint8Array(cells);
    const bonds: [number, number][] = [];
    const bondOf = new Map<number, number>();
    after.forEach((next, i) => {
        let j = next.keys().next().value as number;
        sides[i] = next.size;
        for (let k = 0; k < next.size; k++) {
            ring[i * 6 + k] = j;
            const key = Math.min(i, j) * cells + Math.max(i, j);
            let bond = bondOf.get(key);
            if (bond === undefined) {
                bond = bonds.length;
                bondOf.set(key, bond);
                bonds.push([i, j]);
            }
            bondAt[i * 6 + k] = bond;
            j = next.get(j) as number;
        }
    });
    const ends = Int16Array.from(bonds.flat());
    const lengths = new Float32Array(bonds.length);
    /** The two cells across each bond, which keep the skin from folding flat. */
    const across = new Int16Array(bonds.length * 2);
    const spans = new Float32Array(bonds.length);
    const gap = (i: number, j: number) =>
        Math.hypot(
            rest[i * 3] - rest[j * 3],
            rest[i * 3 + 1] - rest[j * 3 + 1],
            rest[i * 3 + 2] - rest[j * 3 + 2],
        );
    bonds.forEach(([i, j], bond) => {
        lengths[bond] = gap(i, j);
        const left = after[i].get(j) as number;
        const right = after[j].get(i) as number;
        across.set([left, right], bond * 2);
        spans[bond] = gap(left, right);
    });
    return { cells, rest, ring, bondAt, sides, ends, lengths, across, spans };
}

/** A ball in its skin, with a corner lifted to start from. */
export function createPeel(skin: Skin, seed: number) {
    const net = createNet(skin.detail, seed);
    const { cells, rest, ring, bondAt, sides, ends, lengths, across, spans } =
        net;
    const bonds = lengths.length;
    const luck = randomFrom(seed, 'skin');

    /** Where each cell is, and was. */
    const at = Float32Array.from(rest);
    const before = new Float32Array(cells * 3);
    const speed = new Float32Array(cells * 3);
    /** 1 on the ball, 0 loose and -1 gone. */
    const stuck = new Int8Array(cells).fill(1);
    const glue = new Float32Array(cells).fill(1);
    const whole = new Uint8Array(bonds).fill(1);
    const wear = new Float32Array(bonds);
    const strength = new Float32Array(bonds);
    /** How close each cell is to tearing, from 0 to 1. For the picture and the sound. */
    const strain = new Float32Array(cells);
    /** How the ball has rolled: 3 rows of 3. */
    const roll = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

    const START = unit([0.05, 0.5, 0.86]);
    const spots: Vector[] = [];
    for (let tries = 0; spots.length < skin.spots.count && tries < 900; tries++) {
        const up = luck.next() * 2 - 1;
        const turn = luck.next() * Math.PI * 2;
        const flat = Math.sqrt(1 - up * up);
        const spot: Vector = [flat * Math.cos(turn), flat * Math.sin(turn), up];
        if (dot(spot, START) < 0.8 && spots.every((s) => dot(s, spot) < 0.66))
            spots.push(spot);
    }
    for (let bond = 0; bond < bonds; bond++) {
        const i = ends[bond * 2] * 3;
        const j = ends[bond * 2 + 1] * 3;
        const middle = unit([
            rest[i] + rest[j],
            rest[i + 1] + rest[j + 1],
            rest[i + 2] + rest[j + 2],
        ]);
        let weak = 1;
        for (const spot of spots) {
            const far = Math.acos(Math.min(1, dot(spot, middle)));
            const part = Math.min(1, far / skin.spots.radius);
            weak = Math.min(
                weak,
                skin.spots.strength + (1 - skin.spots.strength) * part * part,
            );
        }
        strength[bond] = skin.strength * weak * (0.85 + 0.3 * luck.next());
    }

    let loose: number[] = [];
    /** Bonds that move at least one cell. */
    let pulls: number[] = [];
    let changed = true;
    /** The hand took hold or let go, which can't wait. */
    let urgent = true;
    let left = cells;
    let pieces = 0;
    let held = -1;
    let grip = new Set<number>();
    const hand: [number, number, number] = [0, 0, 0];
    const target: [number, number, number] = [0, 0, 0];
    let tension = 0;
    let ticks = 0;
    let news: Happening[] = [];

    const isCut = (i: number) => {
        for (let k = 0; k < sides[i]; k++)
            if (!whole[bondAt[i * 6 + k]]) return true;
        return false;
    };
    function detach(i: number) {
        if (stuck[i] !== 1) return;
        stuck[i] = 0;
        left--;
        changed = true;
        news.push('peel');
    }
    function cut(bond: number) {
        if (!whole[bond]) return;
        whole[bond] = 0;
        changed = true;
        news.push('tear');
    }

    /** All cells that hang together with this one, going only over cells that `ok` accepts. */
    function joined(from: number, ok: (i: number) => boolean, most = cells) {
        const found = [from];
        const seen = new Set(found);
        for (let n = 0; n < found.length && found.length < most; n++) {
            const i = found[n];
            for (let k = 0; k < sides[i]; k++) {
                const j = ring[i * 6 + k];
                if (!whole[bondAt[i * 6 + k]] || seen.has(j) || !ok(j)) continue;
                seen.add(j);
                found.push(j);
            }
        }
        return found;
    }

    /** Finds pieces that came off, and crumbs that nobody should have to pick at. */
    function sort() {
        const seen = new Uint8Array(cells);
        for (let i = 0; i < cells; i++) {
            if (seen[i] || stuck[i] < 0) continue;
            const group = joined(i, (j) => stuck[j] >= 0);
            for (const j of group) seen[j] = 1;
            const holds = group.filter((j) => stuck[j] === 1);
            if (holds.length > 0 && holds.length === group.length) {
                if (group.length > CRUMB || !group.some(isCut)) continue;
                for (const j of holds) detach(j);
            } else if (holds.length > 0) {
                // The last bit of a large flap goes with it.
                if (holds.length > 2 || group.length < 12) continue;
                for (const j of holds) detach(j);
            }
            off(group);
        }
    }

    /** Pieces that are off the ball, until they lie still. */
    const flying: { cells: number[]; age: number; way: Vector }[] = [];
    /** Pieces that lie still, which are handed over once. */
    let landed: number[][] = [];
    const isFlying = new Uint8Array(cells);
    function off(group: number[]) {
        if (isFlying[group[0]]) return;
        const mine = held >= 0 && group.includes(held);
        const middle = [0, 0, 0];
        for (const i of group) {
            isFlying[i] = 1;
            for (let n = 0; n < 3; n++)
                middle[n] += at[i * 3 + n] / group.length;
        }
        // It goes the way it was pulled, over the edge of the ball and onto the table.
        const way = mine
            ? unit([target[0], target[1], 0])
            : unit([middle[0], middle[1], 0]);
        const spin = (luck.next() - 0.5) * 5;
        const pace = group.length > CRUMB ? 2.5 : 1.6;
        for (const i of group) {
            const x = at[i * 3] - middle[0];
            const y = at[i * 3 + 1] - middle[1];
            speed[i * 3] = way[0] * pace - y * spin;
            speed[i * 3 + 1] = way[1] * pace + x * spin;
            speed[i * 3 + 2] = 1.1;
        }
        flying.push({ cells: group, age: 0, way });
        if (group.length > CRUMB) {
            pieces++;
            news.push('piece');
        }
        if (mine) letGo();
    }

    function letGo() {
        if (held >= 0) changed = urgent = true;
        held = -1;
        grip = new Set();
        tension = 0;
        toEdge = undefined;
    }

    /** Lists what moves, after something came loose or tore. */
    function list() {
        loose = [];
        pulls = [];
        ties.count = folds.count = 0;
        for (let i = 0; i < cells; i++) if (stuck[i] === 0) loose.push(i);
        for (let bond = 0; bond < bonds; bond++) {
            const i = ends[bond * 2];
            const j = ends[bond * 2 + 1];
            if (whole[bond] && (stuck[i] === 0 || stuck[j] === 0)) {
                pulls.push(bond);
                add(ties, i, j, lengths[bond], skin.give);
            }
            const a = across[bond * 2];
            const b = across[bond * 2 + 1];
            if (whole[bond] && (stuck[a] === 0 || stuck[b] === 0)) {
                const tied = (one: number, two: number) => {
                    for (let k = 0; k < sides[one]; k++)
                        if (ring[one * 6 + k] === two)
                            return whole[bondAt[one * 6 + k]] === 1;
                    return false;
                };
                if (tied(a, i) && tied(a, j) && tied(b, i) && tied(b, j))
                    add(folds, a, b, spans[bond], skin.bend);
            }
        }
        changed = false;
    }

    /** Pairs of cells that keep their distance, laid out for speed: this is most of the work. */
    function pairs() {
        const room = bonds;
        return {
            count: 0,
            a: new Int32Array(room),
            b: new Int32Array(room),
            length: new Float64Array(room),
            /** How much of an error each side makes up for. */
            one: new Float64Array(room),
            two: new Float64Array(room),
        };
    }
    type Pairs = ReturnType<typeof pairs>;
    const ties = pairs();
    const folds = pairs();
    function add(to: Pairs, i: number, j: number, length: number, give: number) {
        const wi = stuck[i] === 0 && i !== held ? 1 : 0;
        const wj = stuck[j] === 0 && j !== held ? 1 : 0;
        const n = to.count++;
        to.a[n] = i * 3;
        to.b[n] = j * 3;
        to.length[n] = length;
        to.one[n] = wi / (wi + wj + give);
        to.two[n] = wj / (wi + wj + give);
    }
    /** Moves the cells of each pair toward the distance they should have. */
    function keep(list: Pairs, from: number, to: number, step: number) {
        const { a, b, length, one, two } = list;
        for (let n = from; n !== to; n += step) {
            const i = a[n];
            const j = b[n];
            const x = at[j] - at[i];
            const y = at[j + 1] - at[i + 1];
            const z = at[j + 2] - at[i + 2];
            const part = 1 - length[n] / (Math.sqrt(x * x + y * y + z * z) || 1e-6);
            const p = part * one[n];
            const q = part * two[n];
            at[i] += x * p;
            at[i + 1] += y * p;
            at[i + 2] += z * p;
            at[j] -= x * q;
            at[j + 1] -= y * q;
            at[j + 2] -= z * q;
        }
    }

    const spacing = lengths.reduce((sum, length) => sum + length, 0) / bonds;
    /** How far a cell is from where it would be if it were still stuck, in cells. */
    function moved(i: number) {
        const a = i * 3;
        let sum = 0;
        for (let r = 0; r < 3; r++) {
            const home =
                roll[r * 3] * rest[a] +
                roll[r * 3 + 1] * rest[a + 1] +
                roll[r * 3 + 2] * rest[a + 2];
            sum += (at[a + r] - home) ** 2;
        }
        return Math.sqrt(sum) / spacing;
    }

    /** How far from the middle each loose cell has to stay. */
    const least = new Float32Array(cells).fill(1);

    function substep(h: number) {
        const slow = Math.exp(-h * 4);
        // Pieces that are off drop onto the table. Skin that hangs on moves as if held back.
        const free = Math.exp(-h * 1.2);
        for (const i of loose) {
            const drag = isFlying[i] ? free : slow;
            for (let n = i * 3; n < i * 3 + 3; n++) {
                before[n] = at[n];
                speed[n] *= drag;
            }
            speed[i * 3 + 2] -= GRAVITY * h;
            for (let n = i * 3; n < i * 3 + 3; n++) at[n] += speed[n] * h;
        }
        if (held >= 0) {
            const pace = Math.min(1, h * 22);
            for (let n = 0; n < 3; n++) {
                hand[n] += (target[n] - hand[n]) * pace;
                at[held * 3 + n] = hand[n];
            }
        }
        // Back and forth, so that a pull runs both ways through the skin.
        keep(ties, 0, ties.count, 1);
        keep(folds, 0, folds.count, 1);
        keep(ties, ties.count - 1, -1, -1);
        for (const i of loose) {
            const a = i * 3;
            // The hand keeps out of the ball by itself.
            if (i !== held) {
                const far =
                    Math.sqrt(at[a] ** 2 + at[a + 1] ** 2 + at[a + 2] ** 2) || 1;
                // Exactly where stuck skin is, or loose skin would peel its neighbors by lying there.
                // Skin that is folded over lies on top.
                if (far < least[i]) {
                    const out = least[i] / far;
                    at[a] *= out;
                    at[a + 1] *= out;
                    at[a + 2] *= out;
                }
                // Pieces stay where they can be seen.
                if (isFlying[i])
                    for (let n = 0; n < 2; n++) {
                        const over = Math.abs(at[a + n]) - (n ? 1.95 : 1.6);
                        if (over > 0)
                            at[a + n] -= Math.sign(at[a + n]) * over * 0.05;
                    }
                if (at[a + 2] < TABLE) {
                    at[a + 2] = TABLE;
                    at[a] += (before[a] - at[a]) * 0.12;
                    at[a + 1] += (before[a + 1] - at[a + 1]) * 0.12;
                }
            }
            for (let n = a; n < a + 3; n++)
                speed[n] = (at[n] - before[n]) / h;
        }
    }

    const load = new Float32Array(cells * 3);
    /** How much each cell is lifted, or is near skin that is, from 0 to 1. */
    const raised = new Float32Array(cells);
    /** Glue lets go and bonds tear, from how far everything is stretched. */
    function strainAll(dt: number) {
        load.fill(0);
        strain.fill(0);
        for (const i of loose) {
            const a = i * 3;
            const high =
                Math.sqrt(at[a] ** 2 + at[a + 1] ** 2 + at[a + 2] ** 2) - 1;
            least[i] = 1 + THICK * Math.min(1, Math.max(0, moved(i) - 0.5));
            const own = Math.min(1, Math.max(0, high / spacing));
            raised[i] = Math.max(own, raised[i] * 0.8);
        }
        for (const bond of pulls) {
            const i = ends[bond * 2];
            const j = ends[bond * 2 + 1];
            raised[i] = Math.max(raised[i], raised[j] * skin.spread);
            raised[j] = Math.max(raised[j], raised[i] * skin.spread);
        }
        const most = [0, 0, 0, 0, 0, 0, 0, 0];
        for (let n = 0; n < pulls.length; n++) {
            const bond = pulls[n];
            if (!whole[bond]) continue;
            const i = ends[bond * 2];
            const j = ends[bond * 2 + 1];
            const x = at[j * 3] - at[i * 3];
            const y = at[j * 3 + 1] - at[i * 3 + 1];
            const z = at[j * 3 + 2] - at[i * 3 + 2];
            const now = Math.sqrt(x * x + y * y + z * z) || 1e-6;
            const stretch = now / lengths[bond] - 1;
            if (stretch <= 0) {
                wear[bond] = Math.max(0, wear[bond] - dt * 2);
                continue;
            }
            // Skin that is lifted works its neighbors loose. Skin that lies flat hardly does.
            const free = stuck[i] === 1 ? j : i;
            if (stuck[i] !== stuck[j]) {
                const foot = (free === i ? j : i) * 3;
                const pull =
                    ((free === j ? stretch : -stretch) / now) *
                    raised[free];
                load[foot] += x * pull;
                load[foot + 1] += y * pull;
                load[foot + 2] += z * pull;
            }
            // Fingers hold together what is between them.
            if (grip.has(i) && grip.has(j)) continue;
            const part = stretch / strength[bond];
            const close = Math.min(1, part);
            strain[i] = Math.max(strain[i], close);
            strain[j] = Math.max(strain[j], close);
            // Sides that tear are how a strip is made. A split starts in the loose part.
            if (part > most[7] && stuck[i] === 0 && stuck[j] === 0 && !isFlying[i]) {
                const place = most.findIndex((one) => part > one);
                most.splice(place, 0, part);
                most.pop();
            }
            if (part > 1 && held >= 0 && !isFlying[i]) {
                wear[bond] += (part - 1) * skin.tearing * dt;
                if (wear[bond] >= 1) {
                    cut(bond);
                    ties.one[n] = ties.two[n] = 0;
                }
            } else wear[bond] = Math.max(0, wear[bond] - dt * 2);
        }
        // One bond says little, so this takes the eighth hardest pull, and evens it out.
        const now = held < 0 ? 0 : Math.min(1, most[7]);
        tension += (now - tension) * Math.min(1, dt * 14);
        for (const bond of pulls)
            for (const i of [ends[bond * 2], ends[bond * 2 + 1]]) {
                if (stuck[i] !== 1) continue;
                const a = i * 3;
                const size = Math.sqrt(
                    load[a] ** 2 + load[a + 1] ** 2 + load[a + 2] ** 2,
                );
                if (size === 0) continue;
                load[a] = load[a + 1] = load[a + 2] = 0;
                if (size <= skin.glue) continue;
                // Only a hand peels. Skin that is let go stays as it is.
                if (held < 0) continue;
                glue[i] -= (size / skin.glue - 1) * skin.release * dt;
                if (glue[i] <= 0) detach(i);
            }
    }

    /**
     * Rolls the ball around an axis, by an angle in radians. All skin on it goes along,
     * except for the loose skin in the hand.
     */
    function rollBy(axis: Vector, angle: number) {
        const [x, y, z] = unit(axis);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const t = 1 - c;
        const by = [
            t * x * x + c,
            t * x * y - s * z,
            t * x * z + s * y,
            t * x * y + s * z,
            t * y * y + c,
            t * y * z - s * x,
            t * x * z - s * y,
            t * y * z + s * x,
            t * z * z + c,
        ];
        const old = Float32Array.from(roll);
        for (let r = 0; r < 3; r++)
            for (let n = 0; n < 3; n++)
                roll[r * 3 + n] =
                    by[r * 3] * old[n] +
                    by[r * 3 + 1] * old[3 + n] +
                    by[r * 3 + 2] * old[6 + n];
        for (let i = 0; i < cells; i++) {
            const a = i * 3;
            if (stuck[i] === 0 && !isFlying[i] && !(held >= 0 && mine.has(i)))
                for (const list of [at, speed]) {
                    const [x, y, z] = [list[a], list[a + 1], list[a + 2]];
                    for (let r = 0; r < 3; r++)
                        list[a + r] =
                            by[r * 3] * x + by[r * 3 + 1] * y + by[r * 3 + 2] * z;
                }
            if (stuck[i] !== 1) continue;
            for (let r = 0; r < 3; r++)
                at[a + r] =
                    roll[r * 3] * rest[a] +
                    roll[r * 3 + 1] * rest[a + 1] +
                    roll[r * 3 + 2] * rest[a + 2];
        }
    }

    /** The way to the edge that is being peeled, looked up now and then. */
    let toEdge: Vector | undefined;
    /** Loose skin that hangs together with what the hand holds. */
    let mine = new Set<number>();
    function findEdge() {
        toEdge = undefined;
        const edge: [number, number, number] = [0, 0, 0];
        mine = new Set(joined(held, (j) => stuck[j] === 0));
        for (const bond of pulls) {
            const i = ends[bond * 2];
            const j = ends[bond * 2 + 1];
            const foot = stuck[i] === 1 ? i : stuck[j] === 1 ? j : -1;
            if (foot < 0 || !mine.has(foot === i ? j : i)) continue;
            // Where it is pulled hardest matters most.
            const much = 0.05 + strain[foot];
            for (let n = 0; n < 3; n++) edge[n] += at[foot * 3 + n] * much;
        }
        if (Math.hypot(...edge) > 1e-3) toEdge = unit(edge);
    }
    /** Keeps that edge in front of the player. */
    function follow(dt: number) {
        const way = toEdge;
        if (!way) return;
        const angle = Math.acos(Math.max(-1, Math.min(1, dot(way, FRONT))));
        if (angle < 0.05) return;
        // From right behind, any way round will do.
        const axis: Vector = angle > 3.1 ? [1, 0, 0] : cross(way, FRONT);
        rollBy(axis, Math.min(angle * 1.8, 1.5) * dt);
    }

    /** Whether there is something to take hold of there: a cut edge, or skin that was pulled away. */
    const canGrab = (i: number) =>
        !isFlying[i] &&
        stuck[i] >= 0 &&
        (isCut(i) || (stuck[i] === 0 && moved(i) > 1));

    // The start: a corner that somebody's thumbnail has lifted already.
    {
        const far = (i: number) =>
            Math.acos(
                Math.min(
                    1,
                    dot(START, [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]]),
                ),
            );
        for (let i = 0; i < cells; i++) if (far(i) < 0.24) detach(i);
        for (let bond = 0; bond < bonds; bond++) {
            const i = ends[bond * 2];
            const j = ends[bond * 2 + 1];
            const middle = (rest[i * 3 + 1] + rest[j * 3 + 1]) / 2;
            // Cut around the top, and still whole at the bottom.
            if (stuck[i] !== stuck[j] && middle > START[1] - 0.06) cut(bond);
        }
        for (let i = 0; i < cells; i++)
            if (stuck[i] === 0) speed[i * 3 + 2] = 1.5 + rest[i * 3 + 1] * 2;
        news = [];
    }
    const total = left;

    /** Moves a piece clear of the ball, and tells whether it lies still. */
    function settled({ cells: group, age, way }: (typeof flying)[number], dt: number) {
        let x = 0;
        let y = 0;
        let fastest = 0;
        for (const i of group) {
            const a = i * 3;
            x += at[a] / group.length;
            y += at[a + 1] / group.length;
            fastest = Math.max(
                fastest,
                Math.abs(speed[a]) + Math.abs(speed[a + 1]) + Math.abs(speed[a + 2]),
            );
        }
        if (Math.hypot(x, y) < CLEAR)
            for (const i of group) {
                speed[i * 3] += way[0] * PUSH * dt;
                speed[i * 3 + 1] += way[1] * PUSH * dt;
            }
        return age > 0.5 && (fastest < 0.3 || age > 4);
    }

    return {
        net,
        at,
        stuck,
        whole,
        strain,
        roll,
        spots,
        canGrab,
        isFlying,
        /** Loose cells, also those that fly. */
        loose: () => loose,
        /** How much of the skin is off, from 0 to 1. */
        done: () => 1 - left / total,
        pieces: () => pieces,
        ticks: () => ticks,
        /** How close the pull is to splitting the skin, from 0 to 1. */
        tension: () => tension,
        holding: () => held >= 0,
        /** Which cell the hand holds, or -1. */
        held: () => held,
        /** Takes hold of a cell. An edge that is still stuck gets a thumb under it. */
        grab(i: number) {
            if (!canGrab(i)) return false;
            const near = [i];
            for (let k = 0; k < sides[i]; k++)
                if (whole[bondAt[i * 6 + k]]) near.push(ring[i * 6 + k]);
            if (stuck[i] === 1) for (const j of near) detach(j);
            held = i;
            mine = new Set(joined(i, (j) => stuck[j] === 0));
            changed = urgent = true;
            grip = new Set(near);
            for (const j of near)
                for (let k = 0; k < sides[j]; k++)
                    if (whole[bondAt[j * 6 + k]]) grip.add(ring[j * 6 + k]);
            for (let n = 0; n < 3; n++)
                target[n] = hand[n] = at[i * 3 + n];
            return true;
        },
        /** Where the hand wants to be. */
        pull(to: Vector) {
            for (let n = 0; n < 3; n++) target[n] = to[n];
            // Not through the ball.
            const far = Math.hypot(...target);
            if (far < 1.1) for (let n = 0; n < 3; n++) target[n] *= 1.1 / (far || 1);
        },
        letGo,
        rollBy,
        /** Moves everything on by one tick, and says what happened. */
        tick(): readonly Happening[] {
            ticks++;
            const dt = 1 / TICKS;
            // Looking everything over takes long, so it happens 30 times a second.
            const looks = ticks % 2 === 0;
            if (changed && (looks || urgent)) {
                sort();
                list();
                if (left === 0) news.push('bare');
            }
            urgent = false;
            if (held >= 0 && looks) findEdge();
            for (let n = 0; n < SUBSTEPS; n++) substep(dt / SUBSTEPS);
            strainAll(dt);
            if (held >= 0) follow(dt);
            for (let n = flying.length - 1; n >= 0; n--) {
                const piece = flying[n];
                piece.age += dt;
                if (!settled(piece, dt)) continue;
                flying.splice(n, 1);
                for (const i of piece.cells) stuck[i] = -1;
                landed.push(piece.cells);
                changed = true;
            }
            const all = news;
            news = [];
            return all;
        },
        /** Pieces that lie still since the last call. They don't move again. */
        takeLanded() {
            const all = landed;
            landed = [];
            return all;
        },
    };
}

export type Peel = ReturnType<typeof createPeel>;
