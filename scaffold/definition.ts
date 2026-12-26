import type { Levels } from '../src/gamespec/arcade';
import type { BurstTable } from '../src/gamespec/bursts';
import type { PlayOptions, Tap } from '../src/gamespec/play';
import type { SoundTable } from '../src/gamespec/sound';
import type { GameSpec } from '../src/gamespec/spec';
import type { SpriteTable } from '../src/gamespec/sprites';
import type { TallyItem } from '../src/gamespec/tally';
import type { Trail } from '../src/gamespec/trails';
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
    /** The rules. With `levels`, its first level, such as `levels.spec({ level: 1, seed, carried: {} })`. */
    spec: GameSpec;
    /** Makes it an arcade game: levels that go on until one is lost, and a best score. */
    levels?: Levels;
    /** A disc of this color for each kind, when there are no `sprites`. */
    colors?: Readonly<Record<string, string>>;
    /** Pictures for each kind. */
    sprites?: SpriteTable;
    /** The color of the floor. */
    floor?: string;
    /** The color around the game. */
    page?: string;
    /** Draws what stands still behind the game, once for each size. `unit` is canvas pixels in an arena unit. */
    scene?: (g: CanvasRenderingContext2D, unit: number) => void;
    /** Sounds, and when each one plays. */
    sound?: SoundTable;
    /** Lines that kinds leave behind them. */
    trails?: Readonly<Record<string, Trail>>;
    /** Sparks, rings, rising points and shakes, and when each goes off. */
    bursts?: BurstTable;
    /** Press, pull back and let go to give this command, with an aiming line. */
    flick?: PlayOptions['flick'];
    /** What every tap on the game does, with no button to choose it. */
    tap?: Tap;
    /** Buttons under the game. The first with `tap.stays` starts chosen. */
    tools?: readonly Tool[];
    /** What to count above the game, in place of a line with every counter. */
    tally?: readonly TallyItem[];
    /** Makes the player that shows the game off when the page has `?autoplay`. */
    bot?: () => Player;
}>;
