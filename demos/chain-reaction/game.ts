import { chainReactionExample } from '../../src/gamespec/examples';
import type { GameSpec } from '../../src/gamespec/spec';

export const game = {
    title: 'Chain Reaction',
    instructions:
        'Drag to steer. You shoot slimes on your own, and shots set off the red kegs. Catch the small slimes, then collect 6 gems. Avoid big slimes and blasts.',
    colors: {
        hero: '#3ca8ff',
        bolt: '#8a90a3',
        keg: '#d9483b',
        blast: '#ff9f43aa',
        slime: '#36a76e',
        slimelet: '#7ddc9f',
        gem: '#b05cff',
    } as Record<string, string>,
    spec: chainReactionExample satisfies GameSpec,
};
