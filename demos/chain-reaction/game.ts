import type { GameDefinition } from '../../scaffold/definition';
import { chainReactionExample } from '../../src/gamespec/examples';
import { sound, sprites } from './art';

export const game: GameDefinition = {
    title: 'Chain Reaction',
    cabinet: {
        panel: '#3f6fb5',
        trim: '#101a2c',
        marquee: '#ffe07a',
        buttons: ['#e5281f', '#ffc91f'],
    },
    instructions:
        'Slide your thumb to steer. You shoot slimes on your own, and shots set off the red kegs. Catch the small slimes, then collect 6 gems. Avoid big slimes and blasts.',
    spec: chainReactionExample,
    sprites,
    sound,
};
