import type { LevelStart, Levels } from '../src/gamespec/arcade.js';
import type { AreaMap, MapMarks } from '../src/gamespec/areaMap.js';
import type { BurstTable } from '../src/gamespec/bursts.js';
import type { Cabinet } from '../src/gamespec/cabinet.js';
import type { Scene3D } from '../src/gamespec/chase.js';
import type { Warnings } from '../src/gamespec/edgeArrows.js';
import type { Gauge } from '../src/gamespec/gauge.js';
import type { HowTo } from '../src/gamespec/howTo.js';
import type { PilotOptions } from '../src/gamespec/pilot.js';
import type { PlayOptions, Tap } from '../src/gamespec/play.js';
import type { RadarOptions } from '../src/gamespec/radar.js';
import type { Shapes } from '../src/gamespec/shapes.js';
import type { SoundTable } from '../src/gamespec/sound.js';
import type { SparkStyle, Spray } from '../src/gamespec/sparks.js';
import type { GameSpec } from '../src/gamespec/spec.js';
import type { SpriteTable } from '../src/gamespec/sprites.js';
import type { TallyItem } from '../src/gamespec/tally.js';
import type { Terrain } from '../src/gamespec/terrain.js';
import type { Trail } from '../src/gamespec/trails.js';
import type { Player } from '../src/gamespec/trials.js';
import type { Layer, ViewOptions } from '../src/gamespec/view.js';
import type { MapNode, WorldMap } from '../src/gamespec/worldMap.js';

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

/** One place to play on a map of places. */
export type Place = MapNode &
    Readonly<{
        /** What its button says, such as `West Shoals`. */
        name: string;
        /** One short sentence that helps to choose it. The map shows the glowing one's. */
        about: string;
        /**
         * Its rules. A function gets the `marks` of the whole journey added up,
         * so that what was won in one place can help in every other.
         */
        spec: GameSpec | ((marks: number) => GameSpec);
        /** The player that shows it off when the page has `?autoplay`, if it isn't the game's `bot`. */
        bot?: () => Player;
    }>;

/** A journey: places that open each other, and the map to choose them on. */
export type Places = Omit<WorldMap, 'nodes'> &
    Readonly<{
        nodes: readonly Place[];
        /** The map, drawn as text. */
        map: AreaMap;
        /**
         * The counter that says how well a place was won, from 0 to `most`, such as
         * the hearts that were left. Each place keeps its best as dots on the map.
         */
        marks?: MapMarks &
            Readonly<{
                counter: string;
                /** A few words for the map about what all of them together give, or nothing. */
                gives?: (total: number) => string | undefined;
            }>;
    }>;

/** What a game gives the scaffold. */
export type GameDefinition = Readonly<{
    title: string;
    /** How to play, in two or three short sentences. It is on the title and Pause menus. */
    instructions: string;
    /**
     * The same in three pictures, for a player who can't read yet. The title and Pause
     * menus then show the pictures, with buttons that read `say` aloud and that show
     * the words of `instructions`. It names pictures of `sprites`.
     */
    howTo?: HowTo;
    /** The rules. With `levels`, its first level, such as `levels.spec({ level: 1, seed, carried: {} })`. */
    spec: GameSpec;
    /** Makes it an arcade game: levels that go on until one is lost, and a best score. */
    levels?: Levels;
    /**
     * Offers **Next level** after a win, and gives the rules of that level, from 2
     * up. Level 1 is `spec`. The usual way is one function that makes both, and
     * changes one number a little each time. It could as well pick from a list of
     * levels, bring in a new enemy or draw a map from the level's number.
     *
     * Return `undefined` after the last level. Leave `next` out for a game that is
     * one level, which then only offers to play it again. A lost level is played
     * again. For a game where the score goes on until a level is lost, use
     * `levels` instead.
     */
    next?: (level: number) => GameSpec | undefined;
    /** With `next`, what a level is called, such as `Thin Ice`. The page shows it beside the number when the level starts. */
    called?: (level: number) => string | undefined;
    /**
     * A map of places to tap, where a win opens the next ones. `spec` is the rules of its
     * `start`. The page keeps what was won between visits, under the game's `title`, and
     * every open place can be played again. Start over in the Pause menu starts only the
     * place that is being played, and the map has New journey. Not with `levels` or `next`.
     */
    places?: Places;
    /**
     * The counter that says how well a run went, where more is better. The page
     * keeps the best of each level. Without it, the time that a win took counts.
     * With `levels`, theirs counts.
     */
    score?: string;
    /**
     * Counters that stay with whoever plays from one game to the next, such as coins or
     * hats found. They must be amounts, because what two open tabs earn is added up. The page puts what the player has into the rules
     * before every run, and keeps it when a run is paused, given up or over. A bot's aren't kept.
     */
    keeps?: readonly string[];
    /**
     * Shows who plays on the title, and lets people take turns with progress of their own. Without
     * it, the title shows that only when the device already has more than one player, as in
     * the arcade. For a game that a family opens by itself.
     */
    players?: boolean;
    /** A disc of this color for each kind, when there are no `sprites`. */
    colors?: Readonly<Record<string, string>>;
    /** Pictures for each kind. */
    sprites?: SpriteTable;
    /** The color of the floor. */
    floor?: string;
    /** The colors of the arcade cabinet around the game: its panel, sign and buttons. */
    cabinet?: Cabinet;
    /**
     * Draws what stands still behind the game, once for each size and level.
     * `unit` is canvas pixels in an arena unit. `spec` has the level's rules, so
     * it can draw the walls of a maze from its `spawns`.
     */
    scene?: (
        g: CanvasRenderingContext2D,
        unit: number,
        spec: GameSpec,
        /**
         * From where to where to draw, in arena units: from 0 to the usual width, and
         * farther on both sides in one of the wider `shapes`. `paintSky` fills it all by itself.
         */
        sides: Readonly<{ left: number; right: number }>,
    ) => void;
    /**
     * Wider pictures for wider screens. The page takes whichever looks best, and keeps it
     * until a run is over or the screen is turned. Without it, the game has one shape.
     */
    shapes?: Shapes;
    /** An arrow at the edge for what is out of sight and near enough to hurt. Needs a `view`, and isn't for 3D, which has `arrows`. */
    warnings?: Warnings;
    /**
     * Draws the game in 3D, usually with `(canvas, force) => createScene3D(canvas, options, force)`.
     * The rules, the sounds, the map and the controls stay the same. It needs a
     * joystick: a `pilot`, or a kind with `pointer` movement. Not in an arena that `loops`, or with a `tap`, `flick` or `tools` that tap. Keep the `sprites`: a device that can't draw in 3D
     * shows them instead, and so does the page with `?flat`. With `?3d` it is
     * forced, for pictures of it on a computer without a graphics processor.
     */
    scene3d?: (
        canvas: HTMLCanvasElement,
        force: boolean,
    ) => Scene3D | undefined;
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
    /** Buttons at the bottom of the screen. The first with `tap.stays` starts chosen. */
    tools?: readonly Tool[];
    /** How often the rules run. Defaults to 12. Flying needs about 30. */
    ticksPerSecond?: number;
    /** Shows a part of an arena that is larger than the screen, and follows a kind in it. */
    view?: ViewOptions;
    /**
     * Paints a world seen from above, such as a canyon, in arena units. It runs once
     * for each level, and the view and the `radar` then show their part of the picture, so
     * it may have as much in it as you like. Needs a `view`.
     */
    ground?: (g: CanvasRenderingContext2D, spec: GameSpec) => void;
    /**
     * Scenery that moves, between the `scene` and the game, the farthest first. A
     * function gets the level's rules, for scenery that differs from level to level.
     */
    layers?: readonly Layer[] | ((spec: GameSpec) => readonly Layer[]);
    /** The ground of a level, and its colors from the top down. The rules need the same one as circles. */
    land?: Readonly<{
        of: (start: LevelStart) => Terrain;
        colors: readonly string[];
        /** The color of its edge. */
        line: string;
    }>;
    /**
     * How a thumb steers the kind with `pointer` movement. Leave it out, because
     * the page can tell from the rules: a kind that slides along an `axis`, or
     * that crosses the arena in one tick to be where a tap lands, follows the finger,
     * and any other one, or any in 3D, gets the joystick. The joystick appears where the thumb lands, anywhere on
     * the page. Holding still moves nothing, and sliding moves the kind that way.
     * The arrow keys and WASD work too.
     *
     * - `gradual`, the joystick, is slow for a small slide and faster and faster up to a full one.
     * - `steady` is the joystick at full speed always.
     * - `finger` goes to the finger, which then hides the kind.
     *
     * A game with a `pilot`, a `gun` or a `mind` has its own way to steer. The guide's
     * "Choose the controls" says which control fits which game.
     */
    steer?: 'gradual' | 'steady' | 'finger';
    /**
     * The joystick lets go when this state of the rules begins, and with each level that
     * starts in it. A thumb that is still down has to press again. For a state in which
     * the player looks before they move, as in Courier Run.
     */
    regrips?: string;
    /**
     * How hard an arrow key pushes the joystick in each of these states, from 0 to 1, such as
     * `{ landing: 0.6 }`. For a moment where the player must be gentle, which a key can't be by
     * itself. In every other state a key pushes all the way.
     */
    softKeys?: Readonly<Record<string, number>>;
    /** Flies a kind with one thumb, wherever the finger lands, or with the arrow keys. */
    pilot?: PilotOptions;
    /**
     * A second stick, for the next thumb down or the arrow keys, which leaves WASD
     * to the `pilot`. Both sticks work anywhere on the page, which leaves a space
     * under the game for them. While it is held, `command` goes to the first of `kind` in
     * every tick, aimed that way, always at full strength. Give the command a
     * `spawn` with a `speed`, and a `cost` that a timer fills up again for how fast
     * it shoots. An entity takes one order a tick, so the pilot's kind should carry
     * another one to do the shooting.
     */
    gun?: Readonly<{ kind: string; command: string }>;
    /**
     * An opponent that thinks outside the rules, made once for each game, so it
     * remembers from level to level. Playing a level again makes a new one. It plays beside the person: where it points
     * is where the kind with `pointer` movement goes, and it can give orders.
     * `createForesight` makes one that learns.
     */
    mind?: () => Player;
    /** Sparks behind the pilot's engine. `spray` goes each second, against the way it pushes. */
    exhaust?: Readonly<{
        styles: Readonly<Record<string, SparkStyle>>;
        spray: Omit<Spray, 'at' | 'way'>;
        /**
         * Makes it the wake of a boat: it comes from the back as long as the boat
         * moves, and spreads to both sides, whichever way the engine pushes.
         * `back` is how far the back is from the middle and `side` is half its
         * width, in arena units. For a picture that `heads`.
         */
        wake?: Readonly<{ back: number; side: number }>;
    }>;
    /** Radar arcs of this color ahead of the pilot, while something is in reach of its gun but outside the `within` of its `aim` or `near`. */
    scanner?: string;
    /** A small map of the whole arena. */
    radar?: RadarOptions;
    /** The `scene` fades into `floor` as this counter falls from `from` to 0, such as a day that ends. */
    fades?: Readonly<{ counter: string; from: number }>;
    /** A glass tube over the game for one counter, such as fuel. While a `flick` is pulled back, what it costs blinks. Put it where nothing important happens. */
    gauge?: Gauge;
    /** What to count above the game, in place of every counter by its name but the `gauge`'s. */
    tally?: readonly TallyItem[];
    /** Makes the player that shows the game off when the page has `?autoplay`. */
    bot?: () => Player;
}>;
