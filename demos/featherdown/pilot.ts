import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';

/** What a finger, the keys or a bot ask for: how far to lean, from -1 to 1, and whether to burn. */
export type Stick = Readonly<{ lean: number; burn: boolean }>;

/** The farthest it leans, and how far it turns in a tick, in radians. */
export const MOST_LEAN = 1;
const TURN = 0.13;

export const landerIn = ({ entities }: GameSnapshot) =>
    entities.find(({ kind }) => kind === 'lander');

/** Turns a stick into orders. It rights itself when nobody leans it. */
export function createPilot() {
    let tilt = 0;
    let before = 0;
    let burning = false;
    return {
        /** Call once before every tick. */
        steer(now: GameSnapshot, stick: Stick, order: (order: Order) => void) {
            const target = landerIn(now)?.id;
            before = tilt;
            const by = stick.lean * MOST_LEAN - tilt;
            tilt += Math.max(-TURN, Math.min(TURN, by));
            burning =
                stick.burn && target !== undefined && now.counters.fuel >= 1;
            if (burning && target !== undefined)
                order({
                    command: 'thrust',
                    target,
                    aim: { x: Math.sin(tilt), y: -Math.cos(tilt) },
                });
        },
        /** How far it leans, `part` of the way through the tick. Positive is to the right. */
        tilt: (part = 1) => before + (tilt - before) * part,
        burning: () => burning,
        reset() {
            tilt = 0;
            before = 0;
            burning = false;
        },
    };
}
