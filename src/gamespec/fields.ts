/**
 * Something that moves whatever comes near it: a planet, a black hole, a fan or
 * a magnet. One shape covers them all, and its parts add up, so a `pull` with a
 * `swirl` is a galaxy and a negative `pull` with a `swirl` throws things out in
 * a spiral.
 *
 * Its strength falls off with distance, not distance squared. That is gravity in
 * a flat world: it reaches farther than real gravity, and an orbit never escapes.
 * At any distance well outside the `core`, a thing circles at a speed of
 * `Math.sqrt(pull)`.
 *
 * @ideas gravity; planet; black hole; orbit; magnet; whirlpool; tornado; repulsor; shockwave; particles that react
 * @example { "x": 0, "y": 0, "pull": 900, "swirl": 300, "core": 6 }
 */
export type Field = {
    /** Its middle, across. */
    x: number;
    /** Its middle, down. */
    y: number;
    /** Draws things in. Negative pushes them away. */
    pull?: number;
    /** Pushes things around it, clockwise where y points down. Negative turns the other way. */
    swirl?: number;
    /** How wide the calm middle is. The force is strongest at this distance and fades to nothing at the center, so nothing is flung away. */
    core: number;
    /** Where the force ends. It fades smoothly to nothing there. Without it, the force never ends. */
    reach?: number;
    /** Acts on each thing by its `charge`: things with a charge of -1 feel the opposite, and 0 feels nothing. */
    charged?: boolean;
};

/**
 * Things that fields can move, as one list for each number, which stays fast with
 * tens of thousands. Thing `i` is at `x[i]`, `y[i]`.
 *
 * @plain
 */
export type Bodies = {
    /** How many things there are. The lists can be longer. */
    count: number;
    /** Distance across. */
    x: Float32Array | number[];
    /** Distance down. */
    y: Float32Array | number[];
    /** Speed across, in units per second. */
    vx: Float32Array | number[];
    /** Speed down, in units per second. */
    vy: Float32Array | number[];
    /** What a `charged` field acts on. Everything has a charge of 1 without it. */
    charge?: Float32Array | number[];
};

/**
 * Lets fields change the speed of things over `seconds`. It doesn't move them:
 * add each speed to its place afterwards, which keeps orbits steady. `except`
 * leaves out the field with the same number as each thing, for fields that
 * move each other.
 *
 * It uses no angles, so the same numbers give the same result in every browser.
 */
export function applyFields(
    fields: readonly Field[],
    bodies: Bodies,
    seconds: number,
    except: 'own' | 'none' = 'none',
) {
    const { count, x, y, vx, vy, charge } = bodies;
    fields.forEach((field, own) => {
        const pull = (field.pull ?? 0) * seconds;
        const swirl = (field.swirl ?? 0) * seconds;
        const core = field.core * field.core;
        const fade = field.reach ? 1 / (field.reach * field.reach) : 0;
        const charges = field.charged ? charge : undefined;
        for (let i = 0; i < count; i++) {
            if (except === 'own' && i === own) continue;
            const dx = field.x - x[i];
            const dy = field.y - y[i];
            const square = dx * dx + dy * dy;
            const left = 1 - square * fade;
            if (left <= 0) continue;
            // Something exactly in the middle of a field with no core.
            if (square + core === 0) continue;
            let force = (left * left) / (square + core);
            if (charges) force *= charges[i];
            vx[i] += (dx * pull + dy * swirl) * force;
            vy[i] += (dy * pull - dx * swirl) * force;
        }
    });
}
