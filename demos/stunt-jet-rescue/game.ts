/** How the rescue looks. The rules are in `spec.ts` and the way around in `course.ts`. */
import { svgPicture } from '../../src/gamespec/sprites';
import { bumps, islandFor } from '../stunt-jet/kit/island';
import { defineFlight } from '../stunt-jet/kit/looks';
import { rescueLooks } from '../stunt-jet/kit/rescues';
import { seaLooks } from '../stunt-jet/kit/sea';
import { ace } from './bot';
import { SEA_WAY, plan } from './course';
import { coral, fan, kelp, raft, swimmer, whale, wreckage } from './models';
import { LEVELS, extras, specFor } from './spec';

const setting = islandFor(plan, {
    clear: true,
    // Deep enough to dive, with a bright reef at the bottom.
    seabed: {
        height: (out, at) => Math.max(-22 + 2.5 * bumps(at), out * -0.85),
        color(high, at) {
            if (high < -16)
                return bumps({ x: at.x * 1.7, y: at.y * 1.7 }) > 0.25
                    ? '#c65fb0'
                    : '#e8b56a';
            return high < -7 ? '#3f8f99' : '#7cc4a8';
        },
    },
    more({ scatter, afloat, near, beside }) {
        const reef = (high: number, at: { x: number; y: number }) =>
            high < -16 && near(at) < 30;
        return [
            // The village comes to the airstrip.
            ...['#ef4d3a', '#ffbf3f', '#6fd8c4', '#c65fb0'].map((color, i) => ({
                parts: fan(color, i * 0.17),
                at: Array.from({ length: 18 }, (_, n) => {
                    const side = n % 2 ? 1 : -1;
                    const back = ((n * 7 + i * 3) % 5) * 0.5;
                    return beside(
                        side * (8.6 + back),
                        112 + n * 3.6 + i * 0.9,
                        n % 2 ? 180 : 0,
                    );
                }),
            })),
            { parts: coral('#ff8fb0'), at: scatter(70, reef, 5) },
            { parts: coral('#ffbf3f'), at: scatter(60, reef, 5) },
            { parts: kelp, at: scatter(90, reef, 4) },
            { parts: wreckage, at: scatter(3, reef, 60) },
            { parts: whale, at: afloat(5, 40) },
        ];
    },
});

export const { game, options } = defineFlight({
    title: 'Stunt Jet Rescue',
    instructions:
        'Slide your thumb up to take off. When the jet hovers, hold it over the people in the water to lift them up!',
    plan,
    specFor,
    levels: LEVELS,
    extras,
    setting,
    looks: [
        seaLooks,
        rescueLooks({
            person: swimmer,
            trouble: raft,
            picture: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="14" fill="none" stroke="#ef4d3a" stroke-width="8"/><circle cx="20" cy="20" r="8" fill="#f0c39a"/>',
            ),
            below: 6.4,
            // On the waves.
            high: -SEA_WAY + 0.1,
        }),
    ],
    goal: { label: 'Rescued', counter: 'saved' },
    bot: ace,
});
