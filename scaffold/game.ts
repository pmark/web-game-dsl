import { collectionExample } from '../src/gamespec/examples';
import type { GameDefinition } from './definition';

export const game: GameDefinition = {
    spec: collectionExample,
    title: 'GameSpec starter',
    instructions: 'Slide your thumb to steer toward the coins.',
    colors: { cursor: '#3ca8ff', coin: '#e8ac26', sprite: '#ed6475' },
};
