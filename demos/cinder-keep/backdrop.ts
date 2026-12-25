/** The forge under the keep. Loaded after the game, because ThreeJS is large. */
import { type Look, createBackdrop } from '../../src/gamespec/backdrop.js';

const look: Look = {
    haze: '#2e0f16',
    light: '#cbb8ff',
    ground: { color: '#5b4d66', grates: 0.22 },
    bottom: { color: '#ff9a30', depth: 20 },
    glows: [{ from: 'hot', color: '#ff8430', reach: 8 }],
    scenery: [
        // A crust of dark rock, with the lava showing between.
        {
            shape: 'rock',
            count: 420,
            color: '#4a2224',
            size: [4, 9],
            tall: 0.25,
            depth: [18.6, 19.6],
            where: 'anywhere',
        },
        // Pillars that hold up the keep, and broken ones around it.
        {
            shape: 'pillar',
            count: 26,
            color: '#54415c',
            size: [1.6, 3],
            tall: 9,
            depth: [2, 8],
            where: 'anywhere',
        },
        {
            shape: 'pillar',
            count: 34,
            color: '#6a5474',
            size: [2, 4],
            tall: 7,
            depth: [-3, 4],
            where: 'around',
        },
        {
            shape: 'crystal',
            count: 70,
            color: '#ffa040',
            size: [0.12, 0.3],
            depth: [1, 19],
            where: 'anywhere',
            glows: true,
            rise: 1.6,
        },
    ],
};

export const openForge = (
    canvas: HTMLCanvasElement,
    shown: (visible: boolean) => void,
    force: boolean,
) => createBackdrop(canvas, { look, shown, force });
