import type { SoundTable } from '../../src/gamespec/sound.js';

/**
 * Sounds name tags where they can, like the rules. So a new enemy, or a power
 * that lights things in a new way, is heard without a line here.
 */
export const sound: SoundTable = {
    sounds: {
        shoot: {
            wave: 'triangle',
            notes: [760],
            slide: 0.45,
            seconds: 0.07,
            volume: 0.16,
        },
        hit: {
            wave: 'triangle',
            notes: [240],
            slide: 0.5,
            seconds: 0.1,
            volume: 0.35,
        },
        pop: {
            wave: 'sine',
            notes: [420],
            slide: 0.3,
            seconds: 0.18,
            volume: 0.5,
        },
        ignite: {
            wave: 'noise',
            notes: [1200],
            slide: 5,
            seconds: 0.3,
            volume: 0.22,
        },
        chill: {
            wave: 'sine',
            notes: [1760, 2349],
            seconds: 0.2,
            volume: 0.16,
        },
        boom: [
            {
                wave: 'noise',
                notes: [1500],
                slide: 0.08,
                seconds: 0.5,
                volume: 0.45,
            },
            {
                wave: 'sine',
                notes: [130],
                slide: 0.3,
                seconds: 0.45,
                volume: 0.5,
            },
        ],
        ouch: {
            wave: 'square',
            notes: [330, 220],
            slide: 0.8,
            seconds: 0.24,
            volume: 0.28,
        },
        power: {
            wave: 'triangle',
            notes: [523, 784, 1047],
            seconds: 0.36,
            volume: 0.45,
        },
        bell: [
            { wave: 'sine', notes: [660], seconds: 1.2, volume: 0.4 },
            { wave: 'sine', notes: [1580], seconds: 0.7, volume: 0.2 },
        ],
        win: {
            wave: 'triangle',
            notes: [523, 659, 784, 1047],
            seconds: 0.8,
            volume: 0.5,
        },
        lose: {
            wave: 'triangle',
            notes: [392, 330, 262],
            slide: 0.9,
            seconds: 0.9,
            volume: 0.5,
        },
    },
    cues: [
        { on: 'hurt', who: 'hero', sound: 'ouch' },
        { on: 'spawn', who: 'blast', sound: 'boom' },
        { on: 'spawn', who: 'toll', sound: 'bell' },
        { on: 'remove', who: 'flameCharm', sound: 'power' },
        { on: 'remove', who: 'frostCharm', sound: 'power' },
        { on: 'remove', who: 'star', sound: 'power' },
        { on: 'defeat', who: 'enemy', sound: 'pop' },
        { on: 'hurt', who: 'enemy', sound: 'hit' },
        { on: 'status', status: 'burning', sound: 'ignite' },
        { on: 'status', status: 'chilled', sound: 'chill' },
        { on: 'spawn', who: 'bolt', sound: 'shoot' },
        { on: 'won', sound: 'win' },
        { on: 'lost', sound: 'lose' },
    ],
};
