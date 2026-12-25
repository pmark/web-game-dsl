import type { PlayOptions } from '../src/gamespec/play';
import type { SoundTable } from '../src/gamespec/sound';
import type { GameSpec } from '../src/gamespec/spec';
import type { SpriteTable } from '../src/gamespec/sprites';

/** What a game gives the scaffold. */
export type GameDefinition = Readonly<{
    title: string;
    instructions: string;
    spec: GameSpec;
    /** A disc of this color for each kind, when there are no `sprites`. */
    colors?: Readonly<Record<string, string>>;
    /** Pictures for each kind. */
    sprites?: SpriteTable;
    /** Sounds, and when each one plays. */
    sound?: SoundTable;
    /** Press, pull back and let go to give this command, with an aiming line. */
    flick?: PlayOptions['flick'];
}>;
