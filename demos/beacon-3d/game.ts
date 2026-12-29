/**
 * Beacon Defense in 3D. The rules, sounds, bots, controls and map are those of the
 * flat game, unchanged. This file and `models.ts` only say how it looks.
 */
import type { GameDefinition } from '../../scaffold/definition';
import { randomFrom } from '../../src/gamespec/random';
import {
    type Prop,
    type Scene3DOptions,
    type Setting,
    createScene3D,
} from '../../src/gamespec/scene3d';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { game as flat } from '../beacon-campaign/game';
import { HALF, HEIGHT, WIDTH, canyonOf, places } from '../beacon-campaign/spec';
import { boulder, lighthouse, models, pine, statuses } from './models';

/** From the wet sand up to the tops of the cliffs. */
const ROCK = [
    [-1.2, '#1d5268'],
    [-0.25, '#3b8a8a'],
    [0.5, '#f0c18a'],
    [1.3, '#d0926f'],
    [2.3, '#a86c6c'],
    [3.3, '#835768'],
    [4.4, '#684a6e'],
    [99, '#574374'],
] as const;

/** Slow bumps, the same on every visit. */
const bumps = ({ x, y }: Point) =>
    Math.sin(x * 0.55 + Math.sin(y * 0.41) * 1.7) *
    Math.sin(y * 0.63 + Math.sin(x * 0.37) * 1.3);

/** Two ledges and a flat top, by how far into the rock a place is. */
function cliff(deep: number) {
    const step = (from: number, to: number) => {
        const part = Math.min(1, Math.max(0, (deep - from) / (to - from)));
        return part * part * (3 - 2 * part);
    };
    if (deep < 0) return Math.max(-3, deep * 0.62);
    return (
        0.35 * step(0, 0.5) +
        1.75 * step(0.6, 1.7) +
        1.5 * step(2.8, 4) +
        1.3 * step(5.4, 7) +
        3 * step(12, 26)
    );
}

export function settingOf(spec: GameSpec): Setting {
    // By its canyon, because one place may come with more than one set of rules.
    const route = spec.paths?.[0]?.points;
    const place = places.nodes.find(({ id }) => canyonOf(id).course === route);
    if (!place) throw new Error('These rules are for no canyon of the game');
    const { id } = place;
    const canyon = canyonOf(id);
    const height = (at: Point) => {
        const deep = -canyon.room(at);
        return (
            cliff(deep) + bumps(at) * Math.min(0.55, Math.max(0, deep - 0.6))
        );
    };
    const random = randomFrom(11, id);
    /** Places on the ledges, away from the edge. */
    const scatter = (count: number, from: number, to: number) => {
        const found: { x: number; y: number; size: number; turn: number }[] =
            [];
        for (let i = 0; i < 4000 && found.length < count; i++) {
            const at = {
                x: random.next() * (WIDTH + 24) - 12,
                y: random.next() * (HEIGHT + 24) - 12,
            };
            const deep = -canyon.room(at);
            if (deep < from || deep > to) continue;
            found.push({
                ...at,
                size: 0.75 + random.next() * 0.7,
                turn: random.next() * 360,
            });
        }
        return found;
    };
    const end = canyon.at(1);
    const before = canyon.at(0.96);
    const long = Math.hypot(end.x - before.x, end.y - before.y);
    const on = (HALF + 3.4) / long;
    const props: Prop[] = [
        { parts: pine, at: scatter(150, 2.2, 14) },
        { parts: boulder, at: scatter(70, 0.5, 6) },
        {
            parts: lighthouse,
            at: [
                {
                    x: end.x + (end.x - before.x) * on,
                    y: end.y + (end.y - before.y) * on,
                },
            ],
        },
    ];
    return {
        haze: '#3a3266',
        light: '#ffd0a0',
        shade: '#9d93d8',
        land: {
            height,
            color: (high) =>
                (ROCK.find(([top]) => high < top) ?? ROCK[ROCK.length - 1])[1],
        },
        water: { shallow: '#57b8ad', deep: '#17506b', foam: '#eafff6' },
        props,
        way(at) {
            const part = canyon.part(at);
            const [from, to] = [canyon.at(part - 0.03), canyon.at(part + 0.09)];
            return Math.atan2(to.y - from.y, to.x - from.x);
        },
    };
}

export const options: Scene3DOptions = {
    camera: {
        follows: 'beacon',
        with: 'barge',
        distance: 25,
        pitch: 41,
        ahead: 5,
        wide: 24,
    },
    models,
    statuses,
    bursts: flat.bursts,
    arrows: { drifter: '#ff6f86' },
    setting: settingOf,
};

export const game: GameDefinition = {
    ...flat,
    title: 'Beacon Defense 3D',
    // Small and in a corner, because the way ahead is up the screen.
    radar: flat.radar && { ...flat.radar, width: 14, height: 6 },
    scene3d: (canvas, force) => createScene3D(canvas, options, force),
};
