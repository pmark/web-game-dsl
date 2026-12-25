import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Point, Selector } from './spec.js';

type Entity = GameSnapshot['entities'][number];

/**
 * Changes to the automatic camera. Every one can be left out.
 * @ideas parallax; boss entrances; screen shake; reduced motion
 * @example { follow: 0.7, boss: 'king' }
 */
export type CameraOptions = Readonly<{
    /** How far it leans after the player, from 0 to 1. Defaults to 0.5. */
    follow?: number;
    /** Height above the arena, in arena units. Defaults to the arena's longer side. */
    height?: number;
    /**
     * What makes it lean over and drop lower while present. Defaults to the
     * kind with at least three times the health of every other. `false` turns
     * this off.
     */
    boss?: Selector | false;
    /** Holds still, as it does for people who ask for reduced motion. */
    still?: boolean;
}>;

/**
 * Where the camera is, in arena units. It always looks straight down.
 * @plain
 */
export type CameraView = Readonly<{
    /** Across the arena, as in the game. */
    x: number;
    /** Down the arena, as in the game. */
    y: number;
    /** Above the arena. */
    height: number;
    /** Whether it is still on its way, so drawing should go on. */
    moving: boolean;
}>;

/** How quickly it catches up, per second. Higher is snappier. */
const CATCH_UP = 2.5;
/** How long a hit shakes it, in seconds, and how far, in arena units. */
const SHAKE_SECONDS = 0.35;
const SHAKE_DISTANCE = 0.7;
/** Drifts this far, as a share of the arena, so a game with no player moves too. */
const SWAY = 0.05;

/** Tells whether a kind's name or a tag, its own or from a status, fits an entity. */
export function createMatcher(spec: GameSpec) {
    const kinds = new Map(spec.kinds.map(({ id, tags }) => [id, tags ?? []]));
    const statuses = new Map(
        (spec.statuses ?? []).map(({ id, tags }) => [id, tags ?? []]),
    );
    return (entity: Entity, selector: Selector) =>
        entity.kind === selector ||
        (kinds.get(entity.kind)?.includes(selector) ?? false) ||
        (entity.statuses ?? []).some((id) =>
            statuses.get(id)?.includes(selector),
        );
}

/** Whether a kind, or a status that grants it, is steered by the person. */
const isPlayer = ({ movement }: Pick<GameSpec['kinds'][number], 'movement'>) =>
    movement?.some(({ type }) => type === 'pointer') ?? false;

/** The kind that stands out by its health, if one does. */
export function findBoss({ kinds }: GameSpec): string | undefined {
    const [most, next] = kinds
        .filter((kind) => kind.health && !isPlayer(kind))
        .sort((a, b) => (b.health ?? 0) - (a.health ?? 0));
    const rival = Math.max(
        next?.health ?? 0,
        ...kinds.filter(isPlayer).map(({ health }) => health ?? 0),
    );
    return most && rival > 0 && (most.health ?? 0) >= rival * 3
        ? most.id
        : undefined;
}

/**
 * A camera that directs itself from what happens in the game. It follows the
 * player, leans towards a boss and drops lower, shakes when the player is
 * hurt, rises on a win and sinks on a loss. It only reads snapshots, so it
 * can't change the rules. `createBackdrop` makes one for you.
 */
export function createCamera(options: CameraOptions = {}) {
    const follow = options.follow ?? 0.5;
    let spec: GameSpec | undefined;
    let players = new Set<string>();
    let steering = new Set<string>();
    let matches: ReturnType<typeof createMatcher> = () => false;
    let boss: Selector | undefined;
    let status: GameSnapshot['status'] = 'running';
    let usual = 1;
    let place = { x: 0, y: 0, height: 1 };
    /** Where the player was last seen, to stay there after a defeat. */
    let seen: Point = place;
    let shake = 0;

    const steered = ({ kind, statuses }: Entity) =>
        players.has(kind) ||
        (statuses ?? []).some((status) => steering.has(status));

    /** Goes to the start of a run: above the middle, and higher than usual. */
    function load(next: GameSpec) {
        spec = next;
        const { width, height } = next.arena;
        players = new Set(next.kinds.filter(isPlayer).map(({ id }) => id));
        steering = new Set(
            (next.statuses ?? []).filter(isPlayer).map(({ id }) => id),
        );
        matches = createMatcher(next);
        boss =
            options.boss === false ? undefined : options.boss ?? findBoss(next);
        status = 'running';
        usual = options.height ?? Math.max(width, height);
        seen = { x: width / 2, y: height / 2 };
        place = { ...seen, height: options.still ? usual : usual * 1.6 };
        shake = 0;
    }

    /** Notices hits, wins and losses. Call it after each tick. */
    function ticked(before: GameSnapshot, after: GameSnapshot) {
        status = after.status;
        for (const entity of after.entities) {
            if (!steered(entity)) continue;
            const old = before.entities.find(({ id }) => id === entity.id);
            if ((entity.health ?? 0) < (old?.health ?? 0))
                shake = SHAKE_SECONDS;
        }
    }

    /** Moves on by one display frame. */
    function move({
        entities,
        tick,
        seconds,
    }: Omit<Frame, 'unit'>): CameraView {
        if (!spec || options.still) return { ...place, moving: false };
        const { width, height } = spec.arena;
        const middle = { x: width / 2, y: height / 2 };
        const player = entities.find(steered);
        if (player) seen = player.at;
        const goal = {
            x: middle.x + (seen.x - middle.x) * follow,
            y: middle.y + (seen.y - middle.y) * follow,
            height: usual,
        };
        const watched = boss;
        const rival =
            watched && entities.find((entity) => matches(entity, watched));
        if (rival) {
            goal.x += (rival.at.x - goal.x) * 0.4;
            goal.y += (rival.at.y - goal.y) * 0.4;
            goal.height *= 0.7;
        }
        if (status === 'won') goal.height *= 1.4;
        if (status === 'lost') goal.height *= 0.55;
        goal.x += Math.sin(tick * 0.031) * width * SWAY;
        goal.y += Math.sin(tick * 0.023) * height * SWAY;

        const share = 1 - Math.exp(-CATCH_UP * seconds);
        place = {
            x: place.x + (goal.x - place.x) * share,
            y: place.y + (goal.y - place.y) * share,
            height: place.height + (goal.height - place.height) * share,
        };
        shake = Math.max(0, shake - seconds);
        const push = (shake / SHAKE_SECONDS) ** 2 * SHAKE_DISTANCE;
        const left = Math.max(
            Math.abs(goal.x - place.x),
            Math.abs(goal.y - place.y),
            Math.abs(goal.height - place.height),
        );
        return {
            x: place.x + Math.sin(shake * 70) * push,
            y: place.y + Math.cos(shake * 57) * push,
            height: place.height,
            moving: shake > 0 || left > usual / 500,
        };
    }

    return { load, ticked, move };
}
