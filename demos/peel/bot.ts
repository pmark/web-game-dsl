/** Peels by itself, at a steady speed, for `?autoplay`, pictures and tests. */
import { type Peel, TICKS, type Vector } from './peel';

export function createBot(
    peel: Peel,
    /** How fast its hand moves, in ball radii per second. */
    pace: number,
) {
    let way: [number, number] = [0, 1];
    let hand: [number, number, number] = [0, 0, 0];
    let gone = 0;
    let rest = 0.3 * TICKS;
    let turning = 0;

    /** The loose skin or edge nearest to the player, and which way the skin still goes on. */
    function choose() {
        const { at, stuck, net, canGrab } = peel;
        let best = -1;
        let most = 0.35;
        for (let i = 0; i < net.cells; i++) {
            if (!canGrab(i)) continue;
            const [x, y, z] = at.subarray(i * 3, i * 3 + 3);
            const far = Math.hypot(x, y, z);
            if (far > 1.5) continue;
            const score = z / far - (stuck[i] === 1 ? 0.25 : 0);
            if (score > most) {
                most = score;
                best = i;
            }
        }
        if (best < 0) return false;
        // Away from the skin that is left around there.
        const from = at.subarray(best * 3, best * 3 + 3);
        let x = 0;
        let y = 0;
        for (let i = 0; i < net.cells; i++) {
            if (stuck[i] !== 1) continue;
            const dx = at[i * 3] - from[0];
            const dy = at[i * 3 + 1] - from[1];
            const dz = at[i * 3 + 2] - from[2];
            const near = Math.exp(-(dx * dx + dy * dy + dz * dz) * 3);
            x -= dx * near;
            y -= dy * near;
        }
        const size = Math.hypot(x, y) || 1;
        way = [x / size, y / size];
        hand = [from[0], from[1], from[2]];
        gone = 0;
        return peel.grab(best);
    }

    /** Call before each tick. */
    return function think(): void {
        if (peel.done() >= 1) return;
        if (peel.holding()) {
            const step = pace / TICKS;
            gone += step;
            hand[0] += way[0] * step;
            hand[1] += way[1] * step;
            hand[2] += (1.45 - hand[2]) * 0.06;
            peel.pull(hand as Vector);
            if (gone > 2.4) {
                peel.letGo();
                rest = 0.35 * TICKS;
            }
            return;
        }
        if (rest-- > 0) return;
        if (choose()) return;
        // Nothing to hold on this side.
        turning += 1 / TICKS;
        peel.rollBy([1, Math.sin(turning) * 0.6, 0], 2.2 / TICKS);
    };
}
