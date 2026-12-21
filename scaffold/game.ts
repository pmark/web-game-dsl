import { collectionExample } from '../src/gamespec/examples';
import type { GameSpec } from '../src/gamespec/spec';

export const game = {
    spec: collectionExample satisfies GameSpec,
    title: 'GameSpec starter',
    instructions: 'Drag to steer toward the coins.',
    colors: { cursor: '#3ca8ff', coin: '#e8ac26', sprite: '#ed6475' } as Record<string, string>,
};
