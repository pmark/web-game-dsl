import { randomFrom } from '../../src/gamespec/random.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { Player } from '../../src/gamespec/trials.js';
import { LANDER, TANK, THRUST, game } from './game.js';
import { type Site, type Worth, groundAt, survey } from './land.js';
import { MOST_LEAN, type Stick, createPilot, landerIn } from './pilot.js';

const clamp = (value: number, low: number, high: number) =>
    Math.min(high, Math.max(low, value));

/** Flies over the hills to the pad worth `worth`, then comes down slowly. */
export function autopilot(site: Site, worth: Worth) {
    const pad = site.pads.find((one) => one.worth === worth) ?? site.pads[0];
    let last: { x: number; y: number } | undefined;
    /** Burns part of the time, so that it can push less than the engine does. */
    let owed = 0;
    return (now: GameSnapshot): Stick => {
        const at = landerIn(now)?.at;
        if (!at) return { lean: 0, burn: false };
        const speed = last
            ? { x: at.x - last.x, y: at.y - last.y }
            : site.start.velocity;
        last = at;
        const aside = pad.at.x - at.x;
        // The highest ground on the way there.
        let top = pad.at.y;
        for (let part = 0; part <= 1; part += 0.05)
            top = Math.min(top, groundAt(site.ground, at.x + aside * part));
        const above = Math.abs(aside) < 0.7;
        const height = (above ? pad.at.y : top - 2) - at.y - LANDER;
        let vx = clamp(aside * 0.02, -0.11, 0.11);
        let vy = above
            ? clamp(height * 0.016, 0.022, 0.12)
            : clamp(height * 0.02, -0.08, 0.12);
        for (const moonlet of site.moonlets) {
            const x = at.x - moonlet.x;
            const y = at.y - moonlet.y;
            const gap = Math.sqrt(x * x + y * y);
            const near = clamp((6.5 - gap) / 3, 0, 1) * 0.13;
            // Around it on the side where the pad is, not back up.
            vx += (Math.abs(x) < 1 ? Math.sign(aside) : x / gap) * near;
            vy = Math.min(vy, 0.1 - near) + (y / gap) * near * 0.5;
        }
        const ax = (vx - speed.x) * 0.09;
        const ay = (vy - speed.y) * 0.12 - site.gravity;
        const lean = clamp(Math.atan2(ax, Math.max(0.0012, -ay)), -1, 1);
        owed = Math.min(1, owed + Math.max(0, -ay, Math.abs(ax)) / THRUST);
        const burn = owed >= 1;
        if (burn) owed -= 1;
        return { lean: lean / MOST_LEAN, burn };
    };
}

/** A different site and depth for each seed, with a full tank. */
export const siteFor = (seed: number) => survey(seed, 1 + (seed % 10));
export const specFor = (seed: number) => game(siteFor(seed), TANK);

const flying =
    (make: (seed: number) => (now: GameSnapshot) => Stick) =>
    (seed: number): Player => {
        const pilot = createPilot();
        const stick = make(seed);
        return (now, order) => {
            pilot.steer(now, stick(now), order);
            return undefined;
        };
    };

export const players = {
    idle: flying(() => () => ({ lean: 0, burn: false })),
    /** Holds a finger down now and then, wherever it is. */
    masher: flying((seed) => {
        const random = randomFrom(seed, 'masher');
        let stick: Stick = { lean: 0, burn: false };
        return ({ tick }) => {
            if (tick % 15 === 0)
                stick = {
                    lean: random.next() * 2 - 1,
                    burn: random.next() < 0.45,
                };
            return stick;
        };
    }),
    careful: flying((seed) => autopilot(siteFor(seed), 2)),
    greedy: flying((seed) => autopilot(siteFor(seed), 5)),
};
