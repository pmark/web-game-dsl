/**
 * Sheepdog in 3D. The rules, sounds, bots, buttons and levels are those of the flat
 * game, unchanged. This file and `models.ts` only say how it looks.
 */
import type { GameDefinition } from '../../scaffold/definition';
import { randomFrom } from '../../src/gamespec/random';
import {
    type Scene3DOptions,
    type Setting,
    createScene3D,
} from '../../src/gamespec/scene3d';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { game as flat } from '../sheepdog/game';
import { models, statuses, tree, tuft } from './models';

/** A hill all around the field, which itself is nearly flat. */
const settingOf = ({ arena: { width, height } }: GameSpec): Setting => {
    const outside = ({ x, y }: Point) =>
        Math.max(-x, x - width, -y, y - height, 0);
    const random = randomFrom(4, 'woods');
    const scatter = (count: number, fits: (at: Point) => boolean) => {
        const found: { x: number; y: number; size: number; turn: number }[] =
            [];
        for (let i = 0; i < 2000 && found.length < count; i++) {
            const at = {
                x: random.next() * (width + 36) - 18,
                y: random.next() * (height + 36) - 18,
            };
            if (fits(at))
                found.push({
                    ...at,
                    size: 0.8 + random.next() * 0.6,
                    turn: random.next() * 360,
                });
        }
        return found;
    };
    return {
        haze: '#cfe6df',
        light: '#fff1cf',
        shade: '#8fa6b8',
        land: {
            height: (at) => {
                const far = Math.min(1, outside(at) / 12);
                return 3.5 * far * far * (3 - 2 * far);
            },
            color: (high, { x, y }) =>
                high > 0.3
                    ? '#7aa650'
                    : (Math.floor(x / 3) + Math.floor(y / 3)) % 2
                      ? '#8dbb5e'
                      : '#86b35a',
        },
        props: [
            // Not where they would hide the field from the camera.
            {
                parts: tree,
                at: scatter(70, (at) => outside(at) > 2.5 && at.y < height - 2),
            },
            { parts: tuft, at: scatter(90, (at) => outside(at) < 1) },
        ],
    };
};

export const options: Scene3DOptions = {
    camera: { follows: 'dog', distance: 27, pitch: 50, ahead: 4, wide: 20 },
    models,
    statuses,
    arrows: { wolf: '#ff5a3c' },
    setting: settingOf,
};

export const game: GameDefinition = {
    ...flat,
    title: 'Sheepdog 3D',
    scene3d: (canvas, force) => createScene3D(canvas, options, force),
};
