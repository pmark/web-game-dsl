/** Says how each game is steered. A rule that changes here changes in every game. */
import type { GameSpec } from '../src/gamespec/spec.js';
import type { GameDefinition } from './definition.js';

const pointerOf = ({ movement }: GameSpec['kinds'][number]) =>
    movement?.find((rule) => rule.type === 'pointer');

/** The kind that a thumb or a `mind` leads. */
export const ledKind = ({ kinds }: GameSpec) => kinds.find(pointerOf);

/**
 * Whether a kind may go to the finger, because the finger hides nothing that
 * matters: a paddle that slides along an `axis`, or something that crosses
 * the arena in one tick, to put something down where a tap lands. It is unseen, or
 * a tool such as Chain Reaction's match.
 */
export function suitsFinger({ kinds, arena }: GameSpec): boolean {
    const led = kinds.find(pointerOf);
    const rule = led && pointerOf(led);
    return (
        rule?.type === 'pointer' &&
        (rule.axis !== undefined ||
            rule.speed >= Math.max(arena.width, arena.height))
    );
}

/** How a thumb steers the kind with `pointer` movement, if one does. */
export function steersBy(game: GameDefinition): GameDefinition['steer'] {
    if (!ledKind(game.spec) || game.pilot || game.gun || game.mind)
        return undefined;
    // In 3D no place under a finger is a place in the arena.
    const suits = !game.scene3d && suitsFinger(game.spec);
    return game.steer ?? (suits ? 'finger' : 'gradual');
}
