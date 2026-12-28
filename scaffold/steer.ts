/** Says how each game is steered. A rule that changes here changes in every game. */
import type { GameSpec } from '../src/gamespec/spec.js';
import type { GameDefinition } from './definition.js';

const pointerOf = ({ movement }: GameSpec['kinds'][number]) =>
    movement?.find((rule) => rule.type === 'pointer');

/** The kind that a thumb or a `mind` leads. */
export const ledKind = ({ kinds }: GameSpec) => kinds.find(pointerOf);

/**
 * How a thumb steers the kind with `pointer` movement, if one does. It is with the
 * joystick, unless the kind has to go to the finger: a paddle that slides along an
 * `axis`, or a kind that drops something where a tap lands.
 */
export function steersBy(game: GameDefinition): GameDefinition['steer'] {
    const led = ledKind(game.spec);
    if (!led || game.pilot || game.gun || game.mind) return undefined;
    if (game.steer) return game.steer;
    const pointer = pointerOf(led);
    const slides = pointer?.type === 'pointer' && pointer.axis !== undefined;
    return slides || tapsPlace(game) ? 'finger' : 'gradual';
}

/** Whether a tap puts something down where the finger is. */
export const tapsPlace = ({ tap, tools = [] }: GameDefinition) =>
    [tap, ...tools.map((tool) => tool.tap)].some((one) => one && !one.holds);
