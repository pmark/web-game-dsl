import type { PlayOptions } from '../src/gamespec/play';
import type { SoundTable } from '../src/gamespec/sound';
import type { GameSpec } from '../src/gamespec/spec';
import type { SpriteTable } from '../src/gamespec/sprites';
import type { TallyItem } from '../src/gamespec/tally';
import type { Player } from '../src/gamespec/trials';

/** A button that gives one of the spec's commands. */
export type Tool = Readonly<{
    /** The command's `id`. */
    command: string;
    /** What the button says. */
    label: string;
    /** Shown on the button as what is left to spend, such as a cost's counter. */
    counter?: string;
    /**
     * Leave it out for a button that works at once, on the first entity that
     * can take the command. With it, the button chooses what a tap on the game
     * does: to the nearest that can take it, within `reach` arena units if set.
     */
    tap?: Readonly<{
        reach?: number;
        /** The tap doesn't move the player. */
        holds?: true;
        /** Stays chosen after a tap. Otherwise the next tap only steers. */
        stays?: true;
    }>;
}>;

/** What a game gives the scaffold. */
export type GameDefinition = Readonly<{
    title: string;
    instructions: string;
    spec: GameSpec;
    /** A disc of this color for each kind, when there are no `sprites`. */
    colors?: Readonly<Record<string, string>>;
    /** Pictures for each kind. */
    sprites?: SpriteTable;
    /** The color of the floor. */
    floor?: string;
    /** Sounds, and when each one plays. */
    sound?: SoundTable;
    /** Press, pull back and let go to give this command, with an aiming line. */
    flick?: PlayOptions['flick'];
    /** Buttons under the game. The first with `tap.stays` starts chosen. */
    tools?: readonly Tool[];
    /** What to count above the game, in place of a line with every counter. */
    tally?: readonly TallyItem[];
    /** Makes the player that shows the game off when the page has `?autoplay`. */
    bot?: () => Player;
}>;
