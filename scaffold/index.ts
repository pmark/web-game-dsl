/**
 * What `import ... from 'web-game-dsl'` gives. Every file in src/gamespec has
 * its own name too, such as `web-game-dsl/arcade`.
 */
export type { GameDefinition, Places, Tool } from './definition.js';
export type { GameSpec } from '../src/gamespec/spec.js';
export { createSimulation } from '../src/gamespec/simulation.js';
